<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Recupera tu contraseña</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
                    <tr>
                        <td style="padding:40px 40px 24px;">
                            <p style="margin:0 0 4px;font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#6366f1;font-weight:600;">AUTH-HUB</p>
                            <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#18181b;font-weight:600;">Recupera tu contraseña</h1>
                            <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#3f3f46;">Hola {{ $user->first_name }},</p>
                            <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#3f3f46;">
                                Recibimos una solicitud para restablecer tu contraseña. Haz clic en el botón para elegir una nueva. Este enlace expira en 1 hora.
                            </p>
                            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                                <tr>
                                    <td style="border-radius:10px;background:#18181b;">
                                        <a href="{{ $resetUrl }}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">Restablecer contraseña</a>
                                    </td>
                                </tr>
                            </table>
                            <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#71717a;">
                                Si el botón no funciona, copia y pega este enlace en tu navegador:
                            </p>
                            <p style="margin:0 0 24px;font-size:13px;line-height:1.6;word-break:break-all;">
                                <a href="{{ $resetUrl }}" style="color:#6366f1;">{{ $resetUrl }}</a>
                            </p>
                            <p style="margin:0;font-size:13px;line-height:1.6;color:#a1a1aa;">
                                Si tú no solicitaste esto, puedes ignorar este correo con seguridad.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
