import assert from "node:assert/strict";
import { createServer, type Server } from "node:net";
import {
  sendCustomerEnquiryConfirmation,
  sendEnquiryNotification,
} from "@/lib/enquiry-email";
import { getSmtpEnv } from "@/lib/env";

let server: Server | null = null;
const messages: string[] = [];

function decodeSubject(message: string): string {
  const subject = message
    .replace(/\r?\n[ \t]+/g, "")
    .match(/^Subject:\s*(.*)$/im)?.[1];
  if (!subject) {
    throw new Error("SMTP message did not include a subject.");
  }

  return subject.replace(/=\?UTF-8\?Q\?([^?]*)\?=/gi, (_match, encoded: string) => {
    const bytes = encoded
      .replace(/_/g, " ")
      .replace(/=([0-9a-f]{2})/gi, (_escape, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      );
    return Buffer.from(bytes, "binary").toString("utf8");
  });
}

function decodeMimePart(message: string, mimeType: string): string {
  const contentType = message.indexOf(`Content-Type: ${mimeType};`);
  const bodyStart = message.indexOf("\n\n", contentType);
  const bodyEnd = message.indexOf("\n----", bodyStart + 2);
  if (contentType < 0 || bodyStart < 0 || bodyEnd < 0) {
    throw new Error(`SMTP message did not include a ${mimeType} alternative.`);
  }

  const transferEncoding = message
    .slice(contentType, bodyStart)
    .match(/Content-Transfer-Encoding:\s*([^\n]+)/i)?.[1]
    .trim()
    .toLowerCase();
  const body = message.slice(bodyStart + 2, bodyEnd);
  if (transferEncoding === "quoted-printable") {
    const decoded = body
      .replace(/=\n/g, "")
      .replace(/=([0-9a-f]{2})/gi, (_escape, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      );
    return Buffer.from(decoded, "binary").toString("utf8");
  }
  if (transferEncoding === "base64") {
    return Buffer.from(body, "base64").toString("utf8");
  }
  return body;
}

async function startSmtpStub(): Promise<number> {
  server = createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 localhost ESMTP ready\r\n");
    let input = "";
    let message = "";
    let receivingMessage = false;
    let authStage = 0;

    socket.on("data", (chunk) => {
      input += chunk;
      const lines = input.split("\r\n");
      input = lines.pop() ?? "";

      for (const line of lines) {
        if (receivingMessage) {
          if (line === ".") {
            receivingMessage = false;
            messages.push(message);
            message = "";
            socket.write("250 2.0.0 Message accepted\r\n");
          } else {
            message += `${line}\n`;
          }
          continue;
        }

        const command = line.split(" ", 1)[0].toUpperCase();
        if (command === "EHLO" || command === "HELO") {
          socket.write("250-localhost\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 52428800\r\n");
        } else if (command === "AUTH" && line.toUpperCase().startsWith("AUTH PLAIN")) {
          socket.write("235 2.7.0 Authentication successful\r\n");
        } else if (command === "AUTH" && line.toUpperCase() === "AUTH LOGIN") {
          authStage = 1;
          socket.write("334 VXNlcm5hbWU6\r\n");
        } else if (authStage === 1) {
          authStage = 2;
          socket.write("334 UGFzc3dvcmQ6\r\n");
        } else if (authStage === 2) {
          authStage = 0;
          socket.write("235 2.7.0 Authentication successful\r\n");
        } else if (command === "DATA") {
          receivingMessage = true;
          socket.write("354 End data with <CRLF>.<CRLF>\r\n");
        } else if (command === "QUIT") {
          socket.write("221 2.0.0 Bye\r\n");
          socket.end();
        } else {
          socket.write("250 2.0.0 OK\r\n");
        }
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    server?.once("error", reject);
    server?.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not start the local SMTP test stub.");
  }
  return address.port;
}

async function run(): Promise<void> {
  try {
    const port = await startSmtpStub();
    Object.assign(process.env, {
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(port),
      SMTP_SECURE: "false",
      SMTP_REQUIRE_TLS: "false",
      SMTP_USER: "local-test-user",
      SMTP_PASSWORD: "local-test-password",
      SMTP_FROM: "notifications@example.invalid",
      ENQUIRY_NOTIFICATION_TO: "team@example.invalid",
    });
    const smtp = getSmtpEnv();

    const enquiry = {
      id: "enquiry-id-123",
      name: "Test Customer",
      email: "customer@example.invalid",
      phone: "+1 202 555 0100",
      company: "",
      service: "Lead Generation",
      message: "Please review <script>alert(1)</script> for my request.",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };

    await sendEnquiryNotification(enquiry, smtp);
    await sendCustomerEnquiryConfirmation(enquiry, smtp);

    assert.equal(messages.length, 2);
    const [adminMessage, customerMessage] = messages;
    assert.ok(adminMessage);
    assert.ok(customerMessage);

    assert.equal(
      decodeSubject(adminMessage),
      "New Enquiry Received – Test Customer",
    );
    assert.match(adminMessage, /To: team@example\.invalid/i);
    assert.match(adminMessage, /Content-Type: text\/html/i);
    const adminText = decodeMimePart(adminMessage, "text/plain");
    assert.match(adminText, /Customer Name: Test Customer/);
    assert.match(adminText, /Email Address: customer@example\.invalid/);
    assert.match(adminText, /Phone Number: \+1 202 555 0100/);
    assert.match(adminText, /Company Name: Not provided/);
    assert.match(adminText, /Service \/ Product: Lead Generation/);
    assert.match(adminText, /Subject: Not provided/);
    assert.match(adminText, /Submission Date and Time: Jan 1, 2026/);
    assert.match(adminText, /Enquiry ID: enquiry-id-123/);
    assert.match(
      adminText,
      /Please review <script>alert\(1\)<\/script> for my request\./,
    );
    assert.match(
      decodeMimePart(adminMessage, "text/html"),
      /&lt;script&gt;alert\(1\)&lt;\/script&gt;/,
    );

    assert.equal(
      decodeSubject(customerMessage),
      "Thank You for Your Enquiry – We Have Received Your Request!",
    );
    assert.match(customerMessage, /To: customer@example\.invalid/i);
    const customerText = decodeMimePart(customerMessage, "text/plain");
    assert.match(customerText, /within 24 hours/);
    assert.match(customerText, /Name: Test Customer/);
    assert.match(customerText, /Email: customer@example\.invalid/);
    assert.match(customerText, /Phone: \+1 202 555 0100/);
    assert.match(customerText, /Company: Not provided/);
    assert.match(customerText, /Service \/ Product: Lead Generation/);
    assert.match(customerText, /Subject: Not provided/);
    assert.match(customerText, /Enquiry ID: enquiry-id-123/);
    assert.match(customerText, /Submission Date and Time: Jan 1, 2026/);
    assert.match(
      customerText,
      /Please review <script>alert\(1\)<\/script> for my request\./,
    );
    assert.match(
      decodeMimePart(customerMessage, "text/html"),
      /&lt;script&gt;alert\(1\)&lt;\/script&gt;/,
    );
    console.info("SMTP notification test passed using a local-only mail stub.");
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
    }
  }
}

run().catch((error: unknown) => {
  console.error("SMTP notification test failed", error);
  process.exitCode = 1;
});
