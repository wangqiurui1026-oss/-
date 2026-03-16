import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getMotivationalQuote() {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "为正在准备考研的女生‘婷’写一句简短、充满力量的励志名言。要求：中文，温暖且有力量，不要太长。",
      config: {
        systemInstruction: "你是一个温柔且坚定的考研导师，专门为学生提供情绪价值和动力。",
      },
    });
    return response.text || "星光不问赶路人，时光不负有心人。加油，婷！";
  } catch (error) {
    console.error("Error fetching quote:", error);
    return "星光不问赶路人，时光不负有心人。加油，婷！";
  }
}
