const crypto = require('crypto');

exports.handler = async (event) => {
  const params = event.queryStringParameters || {};
  const userId = params.user_id;
  const amount = parseInt(params.amount, 10) || 0;
  const status = params.status;
  const transId = params.trans_id || '';
  const hash = params.hash || '';

  const SECRET = 'AAwSupZobAJCJg0Ynpd6YblcZlZpoYws';
  const expectedHash = crypto.createHash('md5').update(`${transId}-${SECRET}`).digest('hex');

  if (!hash || hash !== expectedHash) {
    return { statusCode: 403, body: 'Signature invalide' };
  }

  if (status !== '1' || !userId || amount <= 0) {
    return { statusCode: 200, body: 'OK' };
  }

  const DB = Buffer.from("aHR0cHM6Ly9maXJlc3RvcmUuZ29vZ2xlYXBpcy5jb20vdjEvcHJvamVjdHMvZmFzb3RhY2hlczIyNi9kYXRhYmFzZXMvKGRlZmF1bHQpL2RvY3VtZW50cw==", "base64").toString("utf-8");
  const userUrl = `${DB}/utilisateurs/${encodeURIComponent(userId)}`;

  try {
    const res = await fetch(userUrl);
    if (!res.ok) return { statusCode: 404, body: 'Membre introuvable' };

    const data = await res.json();
    const soldeActuel = parseInt(data.fields?.solde?.integerValue || 0, 10);
    await fetch(`${userUrl}?updateMask.fieldPaths=solde`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { solde: { integerValue: String(soldeActuel + amount) } } })
    });

    const patronUrl = `${DB}/stats/patron`;
    const sr = await fetch(patronUrl);
    const ap = sr.ok ? parseInt((await sr.json()).fields?.totalPatron?.integerValue || 0, 10) : 0;
    await fetch(`${patronUrl}?updateMask.fieldPaths=totalPatron`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { totalPatron: { integerValue: String(ap + amount) } } })
    });

    return { statusCode: 200, body: '1' };
  } catch (err) {
    return { statusCode: 500, body: 'Erreur' };
  }
};
