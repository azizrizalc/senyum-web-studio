export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const { text, voiceName = "Kore" } = await request.json();

    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY belum diset." }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const cleanText = String(text || "").replace(/\[.*?\]/g, ", ");
    const ttsUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${env.GEMINI_API_KEY}`;

    const res = await fetch(ttsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Bacakan narasi berikut dengan suara hangat, jernih, empatik, dan natural untuk Yayasan Senyum Bali:\n\n${cleanText}`
              }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      })
    });

    const data = await res.json();
    if (!res.ok) {
      return new Response(JSON.stringify({ error: data.error?.message || "Gagal membuat audio VO" }), {
        status: res.status,
        headers: { "Content-Type": "application/json" }
      });
    }

    const inlineAudio = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inlineAudio?.data) {
      return new Response(JSON.stringify({ error: "Audio tidak ditemukan di respons Gemini" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(
      JSON.stringify({
        audioBase64: inlineAudio.data,
        mimeType: inlineAudio.mimeType || "audio/wav"
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}