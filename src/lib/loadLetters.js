function isExpiredJwtError(error) {
  return error?.code === 'PGRST301' ||
    (error?.status === 401 && /jwt|token/i.test(error?.message ?? '')) ||
    /jwt expired|expired jwt|token expired/i.test(error?.message ?? '');
}

function queryLetters(client) {
  return client
    .from('letters')
    .select('*')
    .order('created_at', { ascending: false });
}

export async function loadLetters(client) {
  const initialResult = await queryLetters(client);
  if (!initialResult.error || !isExpiredJwtError(initialResult.error)) {
    return initialResult;
  }

  const { data: refreshData, error: refreshError } = await client.auth.refreshSession();
  if (refreshError) {
    return {
      data: null,
      error: new Error(`La sesión expiró y no se pudo renovar: ${refreshError.message}`),
    };
  }

  if (!refreshData.session) {
    return {
      data: null,
      error: new Error('La sesión expiró y Supabase no devolvió una sesión renovada. Inicia sesión de nuevo.'),
    };
  }

  return queryLetters(client);
}
