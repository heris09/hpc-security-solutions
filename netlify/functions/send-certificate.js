// Netlify Function: genera el certificado en PDF y lo envía por correo con Resend.
// Variable de entorno requerida en Netlify: RESEND_API_KEY

const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  try {
    const { nombre, cedula, correo, puntaje, fecha } = JSON.parse(event.body);

    if (!nombre || !cedula || !correo || puntaje === undefined) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Faltan datos requeridos' }) };
    }

    // ---------- 1. Generar el PDF del certificado ----------
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([842, 595]); // A4 horizontal
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const green = rgb(0.13, 0.85, 0.54);
    const dark = rgb(0.05, 0.07, 0.1);
    const gray = rgb(0.45, 0.5, 0.55);

    page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: dark });
    page.drawRectangle({ x: 20, y: 20, width: 802, height: 555, borderColor: green, borderWidth: 2 });

    page.drawText('HPC SECURITY SOLUTIONS', {
      x: 300, y: 500, size: 14, font: fontBold, color: green,
    });
    page.drawText('Certificado de Participación', {
      x: 260, y: 450, size: 28, font: fontBold, color: rgb(1, 1, 1),
    });
    page.drawText('Se certifica que', {
      x: 370, y: 390, size: 14, font, color: gray,
    });
    page.drawText(nombre, {
      x: 421 - (nombre.length * 6), y: 350, size: 26, font: fontBold, color: green,
    });
    page.drawText(`Cédula: ${cedula}`, {
      x: 370, y: 320, size: 12, font, color: gray,
    });
    page.drawText('ha completado satisfactoriamente el Programa de Concienciación', {
      x: 190, y: 280, size: 13, font, color: rgb(0.9, 0.9, 0.9),
    });
    page.drawText('en Seguridad de la Información, con un puntaje de ' + puntaje + '/100 en la evaluación final.', {
      x: 140, y: 258, size: 13, font, color: rgb(0.9, 0.9, 0.9),
    });
    page.drawText('Fecha de emisión: ' + fecha, {
      x: 340, y: 200, size: 11, font, color: gray,
    });

    const pdfBytes = await pdfDoc.save();
    const pdfBase64 = Buffer.from(pdfBytes).toString('base64');

    // ---------- 2. Enviar el correo con el PDF adjunto vía Resend ----------
    const resendResp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'HPC Security Solutions <onboarding@resend.dev>',
        to: [correo],
        subject: '🎓 Tu certificado de participación - HPC Security Solutions',
        html: `<p>Hola <strong>${nombre}</strong>,</p>
               <p>¡Felicitaciones! Aprobaste la evaluación final del Programa de Concienciación en Seguridad de la Información con un puntaje de <strong>${puntaje}/100</strong>.</p>
               <p>Adjunto encontrarás tu certificado de participación en PDF. También queda guardado permanentemente en tu cuenta de HPC Security Solutions, por si necesitas descargarlo de nuevo en el futuro.</p>
               <p>Gracias por completar la capacitación.</p>
               <p>— HPC Security Solutions</p>`,
        attachments: [
          {
            filename: `Certificado-${nombre.replace(/\s+/g, '_')}.pdf`,
            content: pdfBase64
          }
        ]
      })
    });

    if (!resendResp.ok) {
      const errText = await resendResp.text();
      return { statusCode: 502, body: JSON.stringify({ error: 'Error al enviar el correo', detail: errText }) };
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };

  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
