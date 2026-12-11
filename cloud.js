// Přihlášení a ukládání přes Firebase REST API, bez knihoven.

const cloudOn = () => Boolean(CLOUD.apiKey && CLOUD.databaseURL);
let idToken; // { value, uid, expires }

async function request(url, options) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || body.error || response.status);
  return body;
}

// Firebase chce e-mail, tak ho vyrobíme ze jména. Nikam se nic neposílá.
async function cloudSign(isNew, name, password) {
  const email = `${(await hashPassword('jmeno', name)).slice(0, 32)}@psani.example`;
  const action = isNew ? 'signUp' : 'signInWithPassword';
  const body = await request(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${CLOUD.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  idToken = null;
  return { uid: body.localId, refresh: body.refreshToken };
}

const userUrl = session => dbUrl(session, `users/${session.uid}`);

async function dbUrl({ uid, refresh }, path) {
  if (idToken?.uid !== uid || idToken.expires < Date.now()) {
    const body = await request(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.apiKey}`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
    });
    idToken = { value: body.id_token, uid, expires: Date.now() + 50 * 60000 };
  }
  return `${CLOUD.databaseURL.replace(/\/$/, '')}/${path}.json?auth=${idToken.value}`;
}

// Ukládá se jako text: Firebase nesnese v názvech tečku ani lomítko, a ty mezi chybami jsou.
async function cloudPull(session) {
  const body = await request(await userUrl(session));
  return body ? JSON.parse(body.data) : null;
}

async function cloudPush(session, user) {
  await request(await userUrl(session), { method: 'PUT', body: JSON.stringify({ data: JSON.stringify(user) }) });
}

// nejdřív pokrok, potom samotný účet
async function cloudDelete(session) {
  await cloudRemoveScore(session);
  await request(await userUrl(session), { method: 'DELETE' });
  await request(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${CLOUD.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: idToken.value }),
  });
  idToken = null;
}

// --- žebříček ---

const scoreUrl = session => dbUrl(session, `leaderboard/${session.uid}`);

async function cloudScores(session) {
  return Object.entries((await request(await dbUrl(session, 'leaderboard'))) || {});
}

// ukládá se jen nejlepší výsledek; vrací, jestli se zapsal
async function cloudPostScore(session, entry) {
  const old = await request(await scoreUrl(session));
  if (old && compareScores(old, entry) <= 0) return false;
  await request(await scoreUrl(session), { method: 'PUT', body: JSON.stringify(entry) });
  return true;
}

async function cloudRemoveScore(session) {
  try {
    await request(await scoreUrl(session), { method: 'DELETE' });
  } catch (error) {
    // bez pravidel pro žebříček tam nic být nemůže, takže není co mazat
    if (!String(error.message).includes('Permission denied')) throw error;
  }
}

function cloudError(message) {
  if (message.includes('OPERATION_NOT_ALLOWED') || message.includes('CONFIGURATION_NOT_FOUND')) return 'Ve Firebase není zapnuté přihlašování Email/Password.';
  if (message.includes('EMAIL_EXISTS')) return 'Tohle jméno už někdo má.';
  if (message.includes('WEAK_PASSWORD')) return 'Heslo musí mít aspoň 6 znaků.';
  if (message.includes('INVALID')) return 'Špatné jméno nebo heslo. Jsi tu poprvé? Založ si účet.';
  if (message.includes('TOO_MANY')) return 'Moc pokusů, chvíli počkej.';
  return 'Nepodařilo se připojit. Zkontroluj internet a zkus to znovu.';
}
