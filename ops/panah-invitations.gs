// Install only in a test spreadsheet copy after the secure service is ready.
// Script Properties: CONTRACT_WORKFLOW_URL, CONTRACT_WORKFLOW_SECRET, CONTRACT_TEST_RECIPIENT.
function panahInviteOnEdit(e) {
  if (!e || !e.range || !e.source) return;
  const cell = e.range, sheet = cell.getSheet();
  if (sheet.getName() !== 'Form Responses 1' || cell.getRow() < 2 ||
      cell.getNumRows() !== 1 || cell.getNumColumns() !== 1 || cell.getColumn() !== 20 ||
      !['Approved', 'تایید', 'تأیید'].includes(String(e.value || '').trim())) return;
  const props = PropertiesService.getScriptProperties();
  const test = String(props.getProperty('CONTRACT_TEST_RECIPIENT') || '').trim().toLowerCase();
  const base = String(props.getProperty('CONTRACT_WORKFLOW_URL') || '').replace(/\/$/, '');
  const secret = props.getProperty('CONTRACT_WORKFLOW_SECRET');
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(5000)) return;
  try {
    const row = cell.getRow();
    const [submittedAt, name, , rawEmail] = sheet.getRange(row, 1, 1, 4).getValues()[0];
    const email = String(rawEmail || '').trim().toLowerCase();
    if (!test || email !== test || !name || !(submittedAt instanceof Date) ||
        !base.startsWith('https://') || !secret ||
        !['Approved', 'تایید', 'تأیید'].includes(String(cell.getValue()).trim())) return;
    const source = e.source.getId() + ':' + sheet.getSheetId() + ':' + submittedAt.getTime();
    const response = UrlFetchApp.fetch(base + '/invite', {
      method: 'post', contentType: 'application/json',
      headers: { 'X-Contract-Secret': secret },
      payload: JSON.stringify({source_ref: source, email: email, full_name: String(name).trim()}),
      muteHttpExceptions: true, followRedirects: false,
    });
    let accepted = false;
    try { accepted = response.getResponseCode() >= 200 && response.getResponseCode() < 300 &&
      JSON.parse(response.getContentText()).ok === true; } catch (_) {}
    cell.setValue(accepted ? 'دعوت ارسال شد' : 'خطا در ارسال دعوت');
  } catch (_) { cell.setValue('خطا در ارسال دعوت'); }
  finally { lock.releaseLock(); }
}
