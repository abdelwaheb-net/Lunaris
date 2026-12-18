// The operator supplies a trusted, read-only snapshot of one specific device.
// Never accept a URL, a device identifier or an instrument command from a client.
function decode(protocol, data) {
  if (protocol === 'ASCOM' && data?.Connected === true) return [data.Altitude, data.Azimuth];
  if (protocol === 'INDI' && data?.connected === true && data.HORIZONTAL_COORD) {
    return [data.HORIZONTAL_COORD.ALT, data.HORIZONTAL_COORD.AZ];
  }
  if (protocol === 'Alpaca') {
    const value = response => response?.ErrorNumber === 0 ? response.Value : undefined;
    if (value(data?.connected) === true) return [value(data.altitude), value(data.azimuth)];
  }
  throw new Error('No reading');
}

export function createTelemetry({authenticate, consumeQuota, instrument}) {
  const origin = process.env.LUNARIS_ORIGIN;
  const reply = (status, body) => new Response(body && JSON.stringify(body), {status, headers:{
    'cache-control':'no-store', 'content-type':'application/json', 'x-content-type-options':'nosniff'
  }});
  return async request => {
    if (request.method !== 'GET') return reply(405);
    if (!origin?.startsWith('https://') || !authenticate || !consumeQuota ||
        !instrument?.canRead || !instrument.snapshot || !instrument.audit) return reply(503);
    if (new URL(request.url).search || (request.headers.get('origin') ?? origin) !== origin ||
        request.headers.get('sec-fetch-site') !== 'same-origin') return reply(403);
    try {
      const actor = await authenticate(request);
      if (!actor?.id) return reply(401);
      if (await instrument.canRead(actor) !== true) return reply(403);
      if (await consumeQuota(actor) !== true) return reply(429);
      const {device, protocol} = instrument;
      if (typeof device !== 'string' || !device.trim() || device.length > 120) return reply(503);
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
      const {observed, data, state} = await instrument.snapshot(signal);
      signal.throwIfAborted();
      if (state === 'busy') return reply(423);
      if (state === 'disconnected') return reply(409);
      if (state === 'unavailable') return reply(503);
      const [altitude, azimuth] = decode(protocol, data);
      if (!Number.isSafeInteger(observed) || observed <= 0 || observed > Date.now() + 5000 ||
          !Number.isFinite(altitude) || Math.abs(altitude) > 90 ||
          !Number.isFinite(azimuth) || azimuth < 0 || azimuth >= 360) return reply(502);
      await instrument.audit({actor:actor.id, device, protocol, at:Date.now(), action:'readTelemetry'});
      return reply(200, {connected:true, device:protocol+' · '+device, observed, altitude, azimuth});
    } catch { return reply(503); }
  };
}
