/**
 * Maison Évrand customer registration email handler.
 *
 * Setup:
 * 1. Create a new Google Apps Script project.
 * 2. Paste this entire file into Code.gs.
 * 3. In Project Settings > Script properties, add:
 *      MAISON_WEBHOOK_TOKEN = a long random secret you create.
 * 4. Deploy > New deployment > Web app.
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web app URL into Vercel as MAISON_REGISTRATION_SCRIPT_URL.
 * 6. Add the exact same secret in Vercel as MAISON_REGISTRATION_WEBHOOK_TOKEN.
 */
const OWNER_EMAIL = "maison.evrand.support@gmail.com";

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const expectedToken = PropertiesService.getScriptProperties().getProperty("MAISON_WEBHOOK_TOKEN");
    if (!expectedToken || payload.token !== expectedToken) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    const fullName = clean(payload.fullName, 100);
    const email = clean(payload.email, 254).toLowerCase();
    const phone = clean(payload.phone, 30);
    const updates = payload.updates === true;
    const submittedAt = clean(payload.submittedAt, 50);

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 7) {
      return jsonResponse({ ok: false, error: "Invalid details" });
    }

    const subject = "New Maison Évrand customer registration";
    const plainBody =
      "A new customer submitted the Maison Évrand registration form.\n\n" +
      "Name: " + fullName + "\n" +
      "Email: " + email + "\n" +
      "Phone: " + phone + "\n" +
      "Store updates opted in: " + (updates ? "Yes" : "No") + "\n" +
      "Submitted (UTC): " + submittedAt + "\n\n" +
      "This is a contact registration only; no password was collected.";
    MailApp.sendEmail({
      to: OWNER_EMAIL,
      subject: subject,
      body: plainBody,
      replyTo: email,
      name: "Maison Évrand Website"
    });

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: "Email delivery failed" });
  }
}

function clean(value, maxLength) {
  return String(value || "").replace(/[\r\n\t]/g, " ").trim().slice(0, maxLength);
}

function jsonResponse(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
