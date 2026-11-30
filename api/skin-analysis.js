export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const apiKey = process.env.AILABTOOLS_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: 'Server API key is not configured.' });
    }

    try {
        const { imageBase64 } = req.body;
        if (!imageBase64) {
            return res.status(400).json({ error: 'Missing image payload' });
        }

        const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const imageBuffer = Buffer.from(base64Data, 'base64');

        const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
        const header = Buffer.from(
            `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="image"; filename="selfie.jpg"\r\n` +
            `Content-Type: image/jpeg\r\n\r\n`
        );
        const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
        const multipart = Buffer.concat([header, imageBuffer, footer]);

        let apiResponse;
        for (let attempt = 0; attempt < 2; attempt++) {
            apiResponse = await fetch('https://ailabapi.com', {
                method: 'POST',
                headers: {
                    'ailabapi-api-key': apiKey,
                    'Content-Type': 'multipart/form-data; boundary=' + boundary,
                    'Content-Length': String(multipart.length)
                },
                body: multipart,
                signal: AbortSignal.timeout(24000)
            });
            if (apiResponse.status !== 503) break;
        }

        const rawText = await apiResponse.text();
        let data;
        try {
            data = JSON.parse(rawText);
        } catch {
            return res.status(502).json({ error: 'Invalid JSON response from analysis vendor' });
        }

        return res.status(apiResponse.status).json(data);
    } catch (error) {
        return res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
}
