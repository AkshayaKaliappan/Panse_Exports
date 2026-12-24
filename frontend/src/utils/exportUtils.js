import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

/**
 * Export data array to an Excel (.xlsx) file
 * @param {Array<Object>} rows Data rows
 * @param {Array<{header: string, key: string}>} columns Column definitions
 * @param {string} baseFilename Output filename prefix
 */
export function exportTableToExcel(rows, columns, baseFilename = 'export') {
  if (!rows || rows.length === 0) {
    throw new Error('No data available to export.');
  }

  // Map rows to display headers
  const formattedData = rows.map((row, index) => {
    const item = { '#': index + 1 };
    columns.forEach((col) => {
      let val = row[col.key];
      if (typeof col.format === 'function') {
        val = col.format(val, row);
      } else if (val === null || val === undefined) {
        val = '';
      }
      item[col.header] = val;
    });
    return item;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');

  const timestamp = format(new Date(), 'yyyyMMdd_HHmm');
  const filename = `Panse_Exports_${baseFilename}_${timestamp}.xlsx`;

  XLSX.writeFile(workbook, filename);
}

/**
 * Export data array to a PDF (.pdf) file
 * @param {Array<Object>} rows Data rows
 * @param {Array<{header: string, key: string}>} columns Column definitions
 * @param {string} title Document Title
 * @param {string} baseFilename Output filename prefix
 */
export function exportTableToPDF(rows, columns, title = 'Export Report', baseFilename = 'export') {
  if (!rows || rows.length === 0) {
    throw new Error('No data available to export.');
  }

  const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' });

  // Branding Title
  doc.setFontSize(14);
  doc.setTextColor(21, 58, 80); // floral navy
  doc.text(`PANSE EXPORTS PRIVATE LIMITED`, 14, 15);

  doc.setFontSize(11);
  doc.setTextColor(86, 128, 148); // floral steel
  doc.text(title, 14, 22);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated on: ${format(new Date(), 'dd/MM/yyyy HH:mm')} | Total Records: ${rows.length}`,
    14,
    28
  );

  const head = [columns.map((c) => c.header)];
  const body = rows.map((row, idx) => {
    return columns.map((col) => {
      if (col.key === '#') return idx + 1;
      let val = row[col.key];
      if (typeof col.format === 'function') {
        val = col.format(val, row);
      } else if (val === null || val === undefined) {
        val = '';
      }
      return String(val);
    });
  });

  autoTable(doc, {
    startY: 32,
    head,
    body,
    theme: 'striped',
    headStyles: {
      fillColor: [21, 58, 80],
      textColor: 255,
      fontSize: 8,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 8,
      textColor: 40
    },
    alternateRowStyles: {
      fillColor: [244, 247, 249]
    },
    margin: { top: 32, left: 14, right: 14 }
  });

  const timestamp = format(new Date(), 'yyyyMMdd_HHmm');
  const filename = `Panse_Exports_${baseFilename}_${timestamp}.pdf`;
  doc.save(filename);
}

