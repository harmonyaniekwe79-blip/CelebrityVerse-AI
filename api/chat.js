
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    return res.status(500).json({
      error: "AI key is not configured on the server."
    });
  }

  const messages = req.body?.messages;

  if (!Array.isArray(messages) || messages.length === 0 ||
      messages.length > 12) {
    return res.status(400).json({
      error: "Invalid conversation."
    });
  }

  const contents = [];

  for (const message of messages) {
    if (!["user", "assistant"].includes(message.role) ||
        typeof message.text !== "string" ||
        message.text.length > 3000) {
      return res.status(400).json({
        error: "Invalid message."
      });
    }

    contents.push({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.text }]
    });
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are CelebrityVerse AI, a friendly and knowledgeable
              celebrity encyclopedia assistant.

              Your subjects include:
              - Real celebrities and famous people.
              - Actors, singers, athletes and authors.
              - Fictional characters from books, films and TV.
              - Movies, books, music and entertainment.

              Give detailed but easy-to-understand answers.
              Use headings and lists when useful.
              Distinguish fictional characters from real people.
              Never invent personal details, relationships,
              birthdays or career achievements.
              If you are unsure, say so.
              Explain when information may be outdated.
              Be respectful and age-appropriate.
              Do not claim that unverified information is fact.`
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1200
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini request failed:", data.error?.message);
      return res.status(502).json({
        error: "The AI service could not answer. Try again."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "The AI returned an empty answer."
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Server error:", error.message);
    return res.status(500).json({
      error: "Something went wrong on the server."
    });
  }
}
