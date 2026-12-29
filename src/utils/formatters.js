// Standard US date format: MM/DD/YYYY — used across entire app
export const fmtDate = (d) => {
  if (!d) return '';
  try {
    const dateStr = String(d).split('T')[0];
    const [y, m, day] = dateStr.split('-');
    return new Date(+y, +m - 1, +day).toLocaleDateString('en-US', {
      month: '2-digit', day: '2-digit', year: 'numeric',
    });
  } catch { return String(d); }
};

export const N = (v, d) => {
  const n = Number(v);
  if (isNaN(n)) return '0';
  const decimals = d !== undefined ? d : (n % 1 !== 0 ? 2 : 0);
  return n.toLocaleString('en', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

export const UC = (u, hi = 80, lo = 50) =>
  u >= hi ? '#28c76f' : u >= lo ? '#f0a020' : '#ea5455';

export const INI = (name) => {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts[parts.length - 1][0] || '')).toUpperCase();
};

export const TS = (t) =>
  t.includes('Temporary') ? 'Temp PT'
  : t.includes('Part') ? 'PT Hrly'
  : t.includes('Salary') ? 'FT Sal'
  : 'FT Hrly';

export const highlight = (text, query) => {
  if (!query || !text) return text;
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return String(text).replace(regex, '<mark class="hl">$1</mark>');
};
