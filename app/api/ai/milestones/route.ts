import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { auth } from "@/auth";

export const runtime = "nodejs";

const requestSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(20).max(2000),
  budget: z
    .string()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter a valid project budget."),
});

const milestoneResponseSchema = z.object({
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(100),
        description: z.string().trim().min(10).max(500),
        amountRupees: z.number().positive(),
        sequence: z.number().int().positive(),
        estimatedDays: z.number().int().positive(),
      })
    )
    .min(2)
    .max(10),
});

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { message: "Please log in to continue." },
        { status: 401 }
      );
    }

    if (session.user.role !== "CLIENT") {
      return NextResponse.json(
        { message: "Only clients can generate milestone suggestions." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const validation = requestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Please provide valid project details.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const budgetRupees = Number(validation.data.budget);
    const budgetPaise = Math.round(budgetRupees * 100);

    if (
      !Number.isSafeInteger(budgetPaise) ||
      budgetPaise <= 0 ||
      budgetPaise > 100000000000
    ) {
      return NextResponse.json(
        { message: "Project budget is outside the supported range." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { message: "AI service is not configured." },
        { status: 503 }
      );
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 12000,
      },
    });

    console.log("Starting Gemini milestone generation.");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: `
You are an experienced software project manager.

Create a practical milestone plan for this freelance project.

PROJECT TITLE:
${validation.data.title}

PROJECT DESCRIPTION:
${validation.data.description}

TOTAL PROJECT BUDGET:
INR ${budgetRupees.toFixed(2)}

REQUIREMENTS:
1. Create between 2 and 10 milestones.
2. Arrange milestones in logical execution order.
3. Give each milestone a clear deliverable.
4. Avoid vague milestone titles.
5. Allocate the entire budget across milestones.
6. The sum of all milestone amounts must equal exactly INR ${budgetRupees.toFixed(2)}.
7. Each milestone must have a positive amount.
8. estimatedDays must be a positive integer.
9. Do not make payment decisions.
10. Return only structured JSON.
      `,
      config: {
        temperature: 0.2,
        maxOutputTokens: 3000,
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: "object",
          properties: {
            milestones: {
              type: "array",
              minItems: 2,
              maxItems: 10,
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  amountRupees: { type: "number" },
                  sequence: { type: "integer" },
                  estimatedDays: { type: "integer" },
                },
                required: [
                  "title",
                  "description",
                  "amountRupees",
                  "sequence",
                  "estimatedDays",
                ],
              },
            },
          },
          required: ["milestones"],
        },
      },
    });

    if (!response.text) {
      return NextResponse.json(
        { message: "AI returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    let parsedResponse: unknown;

    try {
      parsedResponse = JSON.parse(response.text);
    } catch {
      return NextResponse.json(
        { message: "AI returned invalid JSON. Please try again." },
        { status: 502 }
      );
    }

    const result = milestoneResponseSchema.safeParse(parsedResponse);

    if (!result.success) {
      console.error("Invalid Gemini milestone response:", result.error);

      return NextResponse.json(
        { message: "AI generated an invalid milestone plan." },
        { status: 502 }
      );
    }

    const milestones = result.data.milestones
      .sort((a, b) => a.sequence - b.sequence)
      .map((milestone, index) => ({
        ...milestone,
        sequence: index + 1,
      }));

    const totalPaise = milestones.reduce(
      (total, milestone) =>
        total + Math.round(milestone.amountRupees * 100),
      0
    );

    if (totalPaise !== budgetPaise) {
      return NextResponse.json(
        {
          message:
            "AI milestone amounts do not match the project budget. Please generate again.",
        },
        { status: 502 }
      );
    }

    console.log("Gemini milestone generation completed successfully.");

    return NextResponse.json({
      success: true,
      message: "Milestone suggestions generated successfully.",
      suggestions: milestones,
      totalBudget: budgetRupees,
      currency: "INR",
      model: "gemini-3.5-flash-lite",
      requiresClientConfirmation: true,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    console.error("AI milestone generation failed:", message);

    const isTimeout =
      message.toLowerCase().includes("timeout") ||
      message.toLowerCase().includes("timed out");

    const isUnavailable =
      message.includes("503") ||
      message.includes("UNAVAILABLE") ||
      message.includes("high demand");

    if (isTimeout || isUnavailable) {
      return NextResponse.json(
        {
          message: isTimeout
            ? "AI request timed out. Please try again."
            : "Gemini is temporarily unavailable. Please try again shortly.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        message: "Unable to generate milestone suggestions right now.",
      },
      { status: 500 }
    );
  }
}