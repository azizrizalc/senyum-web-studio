export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const { pilar, durasiTarget, topikTambahan, bahasa } = await request.json();

    if (!env.GEMINI_API_KEY) {
      return new Response(
        JSON.stringify({ error: "GEMINI_API_KEY belum diset di Environment Variables." }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" }
        }
      );
    }

    const systemInstruction = `
Kamu adalah Creative Media & Video Producer untuk Yayasan Senyum Bali (Smile Foundation of Bali).
Profil Yayasan: Yayasan kemanusiaan di Bali yang membantu anak-anak & pasien dengan kelainan kraniofasial (bibir sumbing & langit-langit) melalui operasi gratis, perawatan medis, dan pendampingan.
Ciri Khas Konten:
1. Video vertikal (9:16) berdurasi 30-60 detik dengan Voice Over (VO) hangat, jernih, empatik, dan humanis sebagai ciri khas utama.
2. Tokoh utama dalam video adalah Maskot resmi Yayasan Senyum (Si Lengkung) yang memandu cerita dengan variasi pose:
   - "wave": menyapa ramah di pembuka/hook
   - "greeting": menyambut hangat / transisi cerita
   - "explain": menjelaskan program atau informasi
   - "pointing": menunjuk ke arah kartu/poin penting di layar
   - "pointing-up": menunjuk ke arah judul/headline di atas
   - "thinking": memancing pertanyaan reflektif / mitos vs fakta
   - "curious": rasa ingin tahu / membuka topik baru
   - "heart": empati, cerita pasien, dan harapan
   - "support": menguatkan keluarga pasien, relawan, atau donatur
   - "celebrate": kabar baik, pemulihan, atau capaian
   - "thumbs-up": menegaskan langkah positif / tips
   - "call-to-action": ajakan aksi di penutup (cek bio, share, dukung)
3. Variasikan pose_maskot, posisi_maskot, dan tema_visual antar-scene agar tidak berulang terus-menerus dalam satu video.
4. Sertakan juga panduan desain Canva yang jelas untuk cover Reels maupun carousel pendukung.
    `.trim();

    const userPrompt = `
Buatkan paket produksi konten video maskot (30-60 detik) + panduan desain Canva:
- Pilar Konten: ${pilar}
- Target Durasi Video: ${durasiTarget} detik (pastikan jumlah durasi_detik seluruh scene mendekati/sesuai target durasi 30-60 detik)
- Bahasa VO & Caption: ${bahasa}
- Topik / Konteks Khusus: ${topikTambahan || "Edukasi dan ajakan dukungan program operasi senyum anak-anak Bali"}
    `.trim();

    const responseSchema = {
      type: "OBJECT",
      properties: {
        judul_konsep: { type: "STRING" },
        total_durasi_detik: { type: "INTEGER" },
        naskah_vo_lengkap: { type: "STRING" },
        scenes: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              scene_ke: { type: "INTEGER" },
              durasi_detik: { type: "INTEGER" },
              pose_maskot: {
                type: "STRING",
                enum: [
                  "wave",
                  "greeting",
                  "explain",
                  "pointing",
                  "pointing-up",
                  "thinking",
                  "curious",
                  "heart",
                  "support",
                  "celebrate",
                  "thumbs-up",
                  "call-to-action"
                ]
              },
              posisi_maskot: {
                type: "STRING",
                enum: ["center", "bottom-left", "bottom-right"]
              },
              tema_visual: {
                type: "STRING",
                enum: ["warm_cream", "soft_mint", "warm_amber"]
              },
              teks_layar_headline: { type: "STRING" },
              teks_subtitle_vo: { type: "STRING" },
              instruksi_animasi: { type: "STRING" }
            },
            required: [
              "scene_ke",
              "durasi_detik",
              "pose_maskot",
              "posisi_maskot",
              "tema_visual",
              "teks_layar_headline",
              "teks_subtitle_vo",
              "instruksi_animasi"
            ]
          }
        },
        panduan_canva: {
          type: "OBJECT",
          properties: {
            ukuran_kanvas: { type: "STRING" },
            palet_warna_hex: { type: "STRING" },
            kombinasi_font: { type: "STRING" },
            kata_kunci_elemen_canva: { type: "STRING" },
            panduan_layout_cover: { type: "STRING" }
          },
          required: [
            "ukuran_kanvas",
            "palet_warna_hex",
            "kombinasi_font",
            "kata_kunci_elemen_canva",
            "panduan_layout_cover"
          ]
        },
        caption_ig: { type: "STRING" },
        hashtags: { type: "STRING" }
      },
      required: [
        "judul_konsep",
        "total_durasi_detik",
        "naskah_vo_lengkap",
        "scenes",
        "panduan_canva",
        "caption_ig",
        "hashtags"
      ]
    };

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`;
    const geminiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          response_mime_type: "application/json",
          response_schema: responseSchema,
          temperature: 0.75
        }
      })
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return new Response(
        JSON.stringify({ error: data.error?.message || "Error Gemini API" }),
        {
          status: geminiRes.status,
          headers: { "Content-Type": "application/json" }
        }
      );
    }

    return new Response(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}", {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
