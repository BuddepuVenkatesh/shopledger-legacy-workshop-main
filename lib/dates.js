// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Accepts DD/MM/YYYY or YYYY-MM-DD and returns a validated, sortable key.
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  var p;
  var year;
  var month;
  var day;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    p = s.split('-');
    year = parseInt(p[0], 10);
    month = parseInt(p[1], 10);
    day = parseInt(p[2], 10);
  } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    p = s.split('/');
    day = parseInt(p[0], 10);
    month = parseInt(p[1], 10);
    year = parseInt(p[2], 10);
  } else {
    return '';
  }

  var parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return '';
  }

  return String(year).padStart(4, '0') + '-' + pad2(month) + '-' + pad2(day);
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.split('-');
  if (parts.length !== 3 || !s) return 'FY21-22';
  var month = parseInt(parts[1], 10);
  var year = parseInt(parts[0], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
