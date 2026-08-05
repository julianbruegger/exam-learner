<?php
// Minimal, dependency-free SMTP mailer. Sends a multipart (plain + HTML)
// message through an authenticated SMTP server.
//
// Configuration comes from environment secrets:
//   MAIL_SMTP       SMTP host (e.g. asmtp.mail.hostpoint.ch)   [required]
//   MAILUSER        SMTP username / login                       [required]
//   MAIL_PASS       SMTP password                               [required]
//   MAIL_PORT       Port (default 587)                          [optional]
//   MAIL_SECURE     'tls' (STARTTLS) or 'ssl' (implicit TLS).
//                   Defaults to 'ssl' on port 465, else 'tls'.  [optional]
//   MAIL_FROM       From address (defaults to MAILUSER)         [optional]
//   MAIL_FROM_NAME  From display name (default 'Study Portal')  [optional]

function mail_config(): array
{
    $user = getenv('MAILUSER') ?: '';
    $port = (int) (getenv('MAIL_PORT') ?: 587);
    $secure = getenv('MAIL_SECURE') ?: ($port === 465 ? 'ssl' : 'tls');
    return [
        'host'      => getenv('MAIL_SMTP') ?: '',
        'user'      => $user,
        'pass'      => getenv('MAIL_PASS') ?: '',
        'port'      => $port,
        'secure'    => $secure,
        'from'      => getenv('MAIL_FROM') ?: $user,
        'from_name' => getenv('MAIL_FROM_NAME') ?: 'Study Portal',
    ];
}

function smtp_read($fp, string $expected): void
{
    $response = '';
    while (($line = fgets($fp, 515)) !== false) {
        $response .= $line;
        // A space in the 4th column marks the final line of the reply.
        if (isset($line[3]) && $line[3] === ' ') {
            break;
        }
    }
    if (strncmp($response, $expected, strlen($expected)) !== 0) {
        throw new RuntimeException('SMTP: expected ' . $expected . ', got: ' . trim($response));
    }
}

function smtp_write($fp, string $command): void
{
    fwrite($fp, $command . "\r\n");
}

// Send an email. Throws RuntimeException on any failure.
function send_mail(string $toEmail, string $toName, string $subject, string $htmlBody, string $textBody): void
{
    $cfg = mail_config();
    if ($cfg['host'] === '' || $cfg['user'] === '' || $cfg['pass'] === '') {
        throw new RuntimeException('Mail is not configured (MAIL_SMTP / MAILUSER / MAIL_PASS)');
    }

    $remote = ($cfg['secure'] === 'ssl' ? 'ssl://' : 'tcp://') . $cfg['host'] . ':' . $cfg['port'];
    $context = stream_context_create([
        'ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'SNI_enabled' => true],
    ]);

    $fp = @stream_socket_client($remote, $errno, $errstr, 30, STREAM_CLIENT_CONNECT, $context);
    if (!$fp) {
        throw new RuntimeException("SMTP connect failed: {$errstr} ({$errno})");
    }
    stream_set_timeout($fp, 30);

    try {
        smtp_read($fp, '220');
        $ehlo = $_SERVER['HTTP_HOST'] ?? 'localhost';

        smtp_write($fp, 'EHLO ' . $ehlo);
        smtp_read($fp, '250');

        if ($cfg['secure'] === 'tls') {
            smtp_write($fp, 'STARTTLS');
            smtp_read($fp, '220');
            $ok = stream_socket_enable_crypto(
                $fp,
                true,
                STREAM_CRYPTO_METHOD_TLS_CLIENT
                    | STREAM_CRYPTO_METHOD_TLSv1_1_CLIENT
                    | STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT
            );
            if ($ok !== true) {
                throw new RuntimeException('STARTTLS negotiation failed');
            }
            smtp_write($fp, 'EHLO ' . $ehlo);
            smtp_read($fp, '250');
        }

        smtp_write($fp, 'AUTH LOGIN');
        smtp_read($fp, '334');
        smtp_write($fp, base64_encode($cfg['user']));
        smtp_read($fp, '334');
        smtp_write($fp, base64_encode($cfg['pass']));
        smtp_read($fp, '235');

        smtp_write($fp, 'MAIL FROM:<' . $cfg['from'] . '>');
        smtp_read($fp, '250');
        smtp_write($fp, 'RCPT TO:<' . $toEmail . '>');
        smtp_read($fp, '250');
        smtp_write($fp, 'DATA');
        smtp_read($fp, '354');

        $message = build_mime_message($cfg, $toEmail, $toName, $subject, $htmlBody, $textBody);
        // Dot-stuffing: any line starting with '.' must be escaped as '..'.
        $message = preg_replace('/^\./m', '..', $message);
        fwrite($fp, $message . "\r\n.\r\n");
        smtp_read($fp, '250');

        smtp_write($fp, 'QUIT');
    } finally {
        fclose($fp);
    }
}

function build_mime_message(array $cfg, string $toEmail, string $toName, string $subject, string $htmlBody, string $textBody): string
{
    $boundary = '=_alt_' . bin2hex(random_bytes(12));
    $encSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $fromName = '=?UTF-8?B?' . base64_encode($cfg['from_name']) . '?=';
    $toHeader = $toName !== ''
        ? '=?UTF-8?B?' . base64_encode($toName) . '?= <' . $toEmail . '>'
        : $toEmail;

    $headers = [
        'Date: ' . date('r'),
        'From: ' . $fromName . ' <' . $cfg['from'] . '>',
        'To: ' . $toHeader,
        'Subject: ' . $encSubject,
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
    ];

    $parts = [
        '--' . $boundary,
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        chunk_split(base64_encode($textBody)),
        '--' . $boundary,
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        chunk_split(base64_encode($htmlBody)),
        '--' . $boundary . '--',
    ];

    return implode("\r\n", $headers) . "\r\n\r\n" . implode("\r\n", $parts);
}

// Convenience builders for the two transactional emails. -----------------

function send_verification_email(string $toEmail, string $username, string $link): void
{
    $subject = 'Confirm your Study Portal account';
    $text = "Hi {$username},\n\n"
        . "Confirm your email address to activate your Study Portal account:\n{$link}\n\n"
        . "This link expires in 24 hours. If you didn't sign up, you can ignore this email.";
    $html = email_html(
        'Confirm your email',
        "Hi <strong>" . htmlspecialchars($username) . "</strong>, confirm your email address to activate your Study Portal account.",
        'Confirm email',
        $link,
        'This link expires in 24 hours. If you didn&rsquo;t sign up, you can ignore this email.'
    );
    send_mail($toEmail, $username, $subject, $html, $text);
}

function send_reset_email(string $toEmail, string $username, string $link): void
{
    $subject = 'Reset your Study Portal password';
    $text = "Hi {$username},\n\n"
        . "Use the link below to choose a new password:\n{$link}\n\n"
        . "This link expires in 1 hour. If you didn't request this, you can ignore this email.";
    $html = email_html(
        'Reset your password',
        "Hi <strong>" . htmlspecialchars($username) . "</strong>, use the button below to choose a new password.",
        'Reset password',
        $link,
        'This link expires in 1 hour. If you didn&rsquo;t request this, you can safely ignore this email.'
    );
    send_mail($toEmail, $username, $subject, $html, $text);
}

function email_html(string $heading, string $intro, string $buttonLabel, string $link, string $footer): string
{
    $safeLink = htmlspecialchars($link, ENT_QUOTES);
    return <<<HTML
<!doctype html>
<html>
<body style="margin:0;padding:0;background:#0A0A0A;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0A;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#111111;border:1px solid #262626;">
        <tr><td style="padding:36px 32px;">
          <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#777;margin-bottom:20px;">Study Portal</div>
          <h1 style="margin:0 0 16px;font-size:24px;font-weight:800;color:#fff;">{$heading}</h1>
          <p style="margin:0 0 28px;font-size:14px;line-height:1.6;color:#bbb;">{$intro}</p>
          <a href="{$safeLink}" style="display:inline-block;background:#FF3D00;color:#fff;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:14px 28px;">{$buttonLabel}</a>
          <p style="margin:28px 0 0;font-size:11px;line-height:1.6;color:#777;">{$footer}</p>
          <p style="margin:16px 0 0;font-size:11px;line-height:1.6;color:#555;word-break:break-all;">{$safeLink}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
HTML;
}
