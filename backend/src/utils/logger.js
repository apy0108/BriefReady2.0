/**
 * Structured JSON logger for Cloudflare Workers Logs.
 * Never pass secrets, API keys, authorization headers, or raw user payloads.
 */
function emit(level, event, fields = {}) {
  const entry = {
    level,
    event,
    timestamp: new Date().toISOString(),
    ...fields,
  };
  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else {
    console.log(serialized);
  }
}

export function createLogger(baseFields = {}) {
  return {
    info(event, fields = {}) {
      emit('info', event, { ...baseFields, ...fields });
    },
    warn(event, fields = {}) {
      emit('warn', event, { ...baseFields, ...fields });
    },
    error(event, fields = {}) {
      emit('error', event, { ...baseFields, ...fields });
    },
  };
}
