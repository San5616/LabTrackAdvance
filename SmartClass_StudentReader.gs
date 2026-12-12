/**
 * SmartClass_StudentReader.gs — 1-Click Student Sync Bridge
 * Paste this in your Smart Class Google Sheet (Extensions -> Apps Script),
 * Deploy as Web App (Execute as: Me, Who has access: Anyone),
 * and paste the /exec URL in LabTrack Pro -> Menu -> Students & Teachers Directory!
 *
 * Automatically detects columns named: Name/Student Name, Session, Class, Section, Roll/Roll No.
 */

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = (e && e.parameter && e.parameter.sheet) ? e.parameter.sheet : "";
    var sheets = sheetName ? [ss.getSheetByName(sheetName)].filter(Boolean) : ss.getSheets();
    var students = [];

    sheets.forEach(function(sh) {
      var data = sh.getDataRange().getValues();
      if (data.length < 2) return;
      var hdr = data[0].map(function(h) { return String(h || "").trim().toLowerCase(); });

      var iName = hdr.findIndex(function(h) { return h.indexOf("name") > -1 && h.indexOf("father") === -1 && h.indexOf("mother") === -1; });
      if (iName === -1) return;

      var iSession = hdr.findIndex(function(h) { return h.indexOf("session") > -1 || h.indexOf("year") > -1; });
      var iClass = hdr.findIndex(function(h) { return h.indexOf("class") > -1 || h.indexOf("std") > -1; });
      var iSec = hdr.findIndex(function(h) { return h.indexOf("sec") > -1; });
      var iRoll = hdr.findIndex(function(h) { return h.indexOf("roll") > -1; });

      for (var r = 1; r < data.length; r++) {
        var nm = String(data[r][iName] || "").trim();
        if (!nm) continue;
        students.push({
          id: "stu_" + sh.getSheetId() + "_" + r,
          name: nm,
          session: iSession > -1 && data[r][iSession] ? String(data[r][iSession]).trim() : "2026-27",
          cls: iClass > -1 && data[r][iClass] ? String(data[r][iClass]).trim() : sh.getName(),
          section: iSec > -1 && data[r][iSec] ? String(data[r][iSec]).trim() : "A",
          roll: iRoll > -1 && data[r][iRoll] ? String(data[r][iRoll]).trim() : String(r)
        });
      }
    });

    return ContentService
      .createTextOutput(JSON.stringify({ status: "ok", count: students.length, students: students }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: "error", message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
