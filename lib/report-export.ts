import { businessDate, fmtDate, treatItems, treatNet, type Treatment } from "./store";
import { reportTables, type ExportTable, type Report, type ReportTab } from "./reports";

export async function downloadReport(report: Report, tab: ReportTab, format: "xlsx" | "pdf") {
  const tables = reportTables(report, tab);
  const period = `${report.range.start} to ${report.range.end}`;
  const baseName = `shivas-${tab}-${report.range.start}-to-${report.range.end}`;
  if (format === "pdf") {
    await savePDF("Salon reports", period, tables, baseName, true);
    return;
  }

  const { default: writeXlsx } = await import("write-excel-file/browser");
  await writeXlsx(tables.map(({ title, headings, rows }) => ({
    sheet: title,
    columns: headings.map((heading) => ({ width: Math.max(18, heading.length + 4) })),
    data: [
      [title],
      [period],
      headings.map((value) => ({ value, fontWeight: "bold" as const, backgroundColor: "#F3E8DC" })),
      ...rows,
    ],
  }))).toFile(baseName + ".xlsx");
}

async function savePDF(title: string, subtitle: string, tables: ExportTable[], name: string, landscape = false) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait" });
  doc.setProperties({ title, author: "Shiva's Salon" });
  doc.setFontSize(18);
  doc.text("Shiva's Salon", 14, 19);
  doc.setFontSize(12);
  doc.text(title, 14, 27);
  doc.setFontSize(10);
  doc.text(doc.splitTextToSize(subtitle, doc.internal.pageSize.getWidth() - 28), 14, 34);
  let cursor = 48;
  for (const table of tables) {
    if (cursor > doc.internal.pageSize.getHeight() - 35) {
      doc.addPage();
      cursor = 15;
    }
    doc.setFontSize(11);
    doc.text(table.title, 14, cursor);
    autoTable(doc, {
      startY: cursor + 3,
      head: [table.headings],
      body: table.rows.length ? table.rows : [[{ content: "No records in this period.", colSpan: table.headings.length }]],
      headStyles: { fillColor: [104, 71, 45] },
      styles: { fontSize: 9, overflow: "linebreak" },
      didDrawPage: ({ cursor: position }) => {
        if (position) cursor = position.y + 12;
      },
    });
  }
  doc.save(name + ".pdf");
}

export async function downloadReceipt(entry: Treatment) {
  const receipt = entry.receipt;
  const number = receipt?.number ?? "Recorded visit";
  const money = (paise: number) => (paise / 100).toFixed(2);
  const rows = receipt ? receipt.lines.map((line) => [
    line.name, line.quantity, money(line.unitPaise), money(line.unitPaise * line.quantity),
  ]) : [
    [entry.service, 1, entry.price.toFixed(2), entry.price.toFixed(2)],
    ...treatItems(entry).map((item) => [
      item.name, item.qty, item.unitPrice.toFixed(2), (item.qty * item.unitPrice).toFixed(2),
    ]),
  ];
  const meta: ExportTable = {
    title: "Receipt details", headings: ["Field", "Value"], rows: [
      ["Customer", entry.clientName], ["Payment method", entry.paymentMethod || "Unrecorded"],
      ...(receipt?.reference ? [["Payment reference", receipt.reference]] : []),
      ...(entry.voided ? [["Voided on", fmtDate(businessDate(entry.voided.at))], ["Reason", entry.voided.reason]] : []),
    ],
  };
  await savePDF(number, fmtDate(businessDate(entry.date)), [
    meta,
    { title: "Items", headings: ["Item", "Qty", "Unit price (INR)", "Amount (INR)"], rows },
    { title: "Totals", headings: ["Measure", "INR"], rows: [
      ["Discount", (entry.discount || 0).toFixed(2)],
      [entry.voided ? "Original total" : "Total", treatNet(entry).toFixed(2)],
    ] },
  ], receipt?.number ?? "salon-visit");
}
