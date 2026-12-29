import XLSX from 'xlsx-js-style';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';

const HDR_FILL = '1B3A5C';
const HDR_FONT = 'FFFFFF';
const BORDER_DARK = { style: 'thin', color: { rgb: '1B3A5C' } };
const BORDER_LIGHT = { style: 'thin', color: { rgb: 'CCCCCC' } };

const fullBorder = (color) => ({ top: color, bottom: color, left: color, right: color });

export function applyNumFmt(ws, colIndices, fmt) {
  const range = XLSX.utils.decode_range(ws['!ref']);
  colIndices.forEach((c) => {
    for (let r = range.s.r + 1; r <= range.e.r; r++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (ws[addr] && ws[addr].t === 'n') ws[addr].z = fmt;
    }
  });
}

export function styleSheet(ws, colWidths) {
  const range = XLSX.utils.decode_range(ws['!ref']);

  if (colWidths) ws['!cols'] = colWidths.map((w) => ({ wch: w }));

  for (let c = range.s.c; c <= range.e.c; c++) {
    const addr = XLSX.utils.encode_cell({ r: 0, c });
    if (!ws[addr]) continue;
    ws[addr].s = {
      font: { bold: true, color: { rgb: HDR_FONT }, sz: 10 },
      fill: { patternType: 'solid', fgColor: { rgb: HDR_FILL } },
      border: fullBorder(BORDER_DARK),
      alignment: { vertical: 'center', horizontal: 'center', wrapText: false },
    };
  }

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!ws[addr]) ws[addr] = { t: 'z' };
      ws[addr].s = {
        ...(ws[addr].s || {}),
        border: fullBorder(BORDER_LIGHT),
        alignment: { vertical: 'center' },
      };
    }
  }
}

// xlsx-js-style (v0.18.5) does not write freeze panes.
// Work-around: write to raw bytes, unzip, inject <pane> into every sheet XML, rezip.
function injectFreeze(u8) {
  const files = unzipSync(u8);
  Object.keys(files).forEach((name) => {
    if (/^xl\/worksheets\/sheet\d+\.xml$/.test(name)) {
      let xml = strFromU8(files[name]);
      xml = xml.replace(
        /<sheetView([^>]*)\/>/g,
        '<sheetView$1><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>'
      );
      files[name] = strToU8(xml);
    }
  });
  return zipSync(files);
}

export function writeExcel(wb, filename) {
  const raw = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const frozen = injectFreeze(new Uint8Array(raw));
  const blob = new Blob([frozen], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export { XLSX };
