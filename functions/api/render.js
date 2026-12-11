export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { action, scenes, audioBase64, jobId } = body;

    const owner = env.GITHUB_OWNER || "azizrizalc";
    const repo = env.GITHUB_REPO || "senyum-content-studio";
    const token = env.GITHUB_TOKEN;

    if (!token) {
      return new Response(JSON.stringify({ error: "GITHUB_TOKEN belum diset." }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "Senyum-Content-Studio-azizrizalc",
      "Content-Type": "application/json"
    };

    if (action === "start") {
      const id = `job-${Date.now()}`;
      const payloadJson = JSON.stringify(
        {
          audioVoFile: "vo-narasi.wav",
          bgmFile: "bgm-warm.mp3",
          scenes
        },
        null,
        2
      );

      await upsertGithubFile(
        owner,
        repo,
        "remotion-props.json",
        utf8ToBase64(payloadJson),
        `Update remotion-props.json (${id})`,
        ghHeaders
      );

      if (audioBase64) {
        await upsertGithubFile(
          owner,
          repo,
          "public/audio/vo-narasi.wav",
          audioBase64,
          `Update vo-narasi.wav (${id})`,
          ghHeaders
        );
      }

      const dispatchRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/actions/workflows/render-video.yml/dispatches`,
        {
          method: "POST",
          headers: ghHeaders,
          body: JSON.stringify({
            ref: "main",
            inputs: { job_id: id }
          })
        }
      );

      if (!dispatchRes.ok) {
        const errText = await dispatchRes.text();
        return new Response(JSON.stringify({ error: `Gagal trigger workflow: ${errText}` }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ status: "queued", jobId: id }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (action === "status" && jobId) {
      const relRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/tags/${jobId}`, {
        headers: ghHeaders
      });

      if (relRes.ok) {
        const release = await relRes.json();
        const mp4Asset = release.assets?.find((a) => a.name.endsWith(".mp4"));
        if (mp4Asset) {
          return new Response(
            JSON.stringify({
              status: "completed",
              downloadUrl: mp4Asset.browser_download_url
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
      }

      return new Response(JSON.stringify({ status: "rendering" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ error: "Action tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

async function upsertGithubFile(owner, repo, path, base64Content, message, headers) {
  let sha = undefined;
  const getRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, { headers });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  }

  const putRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message,
      content: base64Content,
      sha
    })
  });

  if (!putRes.ok) {
    const errBody = await putRes.text();
    throw new Error(`Gagal menyimpan ${path} ke GitHub: ${errBody}`);
  }
}