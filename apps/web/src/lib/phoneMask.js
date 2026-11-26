// Formata um número de telefone brasileiro.
// Aceita entradas parciais e retorna no formato (DD) NNNNN-NNNN ou (DD) NNNN-NNNN.
export const formatPhone = (value) => {
  if (!value) return '';
  const digits = String(value).replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  let out = '';
  if (digits.length > 0) out = `(${digits.slice(0, 2)}`;
  if (digits.length >= 2) out += `) `;
  if (digits.length <= 10) {
    // fixo: (DD) NNNN-NNNN
    out += digits.slice(2, 6);
    if (digits.length > 6) out += `-${digits.slice(6, 10)}`;
  } else {
    // celular: (DD) NNNNN-NNNN
    out += digits.slice(2, 7);
    if (digits.length > 7) out += `-${digits.slice(7, 11)}`;
  }
  return out;
};

// Remove a formatação, retornando apenas os dígitos.
export const cleanPhone = (value) => (value ? String(value).replace(/\D/g, '') : '');

// Validação simples: DDD + 8 ou 9 dígitos.
export const isValidPhone = (value) => {
  const d = cleanPhone(value);
  return d.length === 10 || d.length === 11;
};
