<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Activate Account | SmartEnroll</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Courier New', Courier, monospace; background-color: #eeeeee;">

    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="min-width: 100%;">
        <tr>
            <td style="padding: 20px 0; text-align: center;">
                
                <div style="max-width: 600px; margin: 0 auto; background-color: #fcfbf4; border: 3px solid #2d3436; padding: 0; box-shadow: 8px 8px 0px #2d3436; text-align: left;">
                    
                    <div style="background-color: #F4D03F; padding: 20px; border-bottom: 3px solid #2d3436; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px; text-transform: uppercase; letter-spacing: 2px; color: #2d3436;">
                            🔑 SmartEnroll
                        </h1>
                        <span style="font-size: 12px; font-weight: bold; background-color: #2d3436; color: #fff; padding: 2px 8px; margin-top: 5px; display: inline-block;">OFFICIAL ACCOUNT</span>
                    </div>

                    <div style="padding: 30px;">
                        <p style="font-size: 16px; margin-bottom: 20px;">
                            Dear <strong>{{ strtoupper($user->first_name . ' ' . $user->last_name) }}</strong>,
                        </p>

                        <p style="font-size: 14px; line-height: 1.6; margin-bottom: 20px;">
                            An official portal account has been created for you. For your security, passwords are never sent via email. Please verify your email address and set your own password using the secure links below.
                        </p>

                        <div style="background-color: #dfe6e9; border: 2px dashed #2d3436; padding: 15px; margin-bottom: 25px;">
                            <strong style="display: block; font-size: 14px; color: #2d3436; text-transform: uppercase; margin-bottom: 15px;">
                                <span style="background-color: #2d3436; color: #fff; padding: 2px 5px;">ACCOUNT</span> DETAILS:
                            </strong>
                            
                            <table width="100%" cellpadding="5" cellspacing="0" style="font-size: 14px;">
                                <tr>
                                    <td style="font-weight: bold; color: #636e72; width: 35%;">ROLE:</td>
                                    <td style="color: #2d3436; font-weight: bold;">{{ strtoupper($user->role) }}</td>
                                </tr>
                                <tr>
                                    <td style="font-weight: bold; color: #636e72;">USERNAME:</td>
                                    <td style="color: #2d3436; font-weight: bold;">{{ $user->email }}</td>
                                </tr>
                                <tr>
                                    <td style="font-weight: bold; color: #636e72;">PASSWORD:</td>
                                    <td style="color: #2d3436; font-weight: bold;">Protected (Set via secure link below)</td>
                                </tr>
                            </table>
                        </div>

                        <div style="text-align: center; margin-bottom: 15px;">
                            <a href="{{ $verificationUrl }}" style="background-color: #2d3436; color: #ffffff; padding: 12px 25px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block; border: 1px solid #000; text-transform: uppercase;">
                                1. Verify Email Address &rarr;
                            </a>
                        </div>

                        @if(! empty($setupPasswordUrl))
                            <div style="text-align: center; margin-bottom: 25px;">
                                <a href="{{ $setupPasswordUrl }}" style="background-color: #F4D03F; color: #2d3436; padding: 12px 25px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block; border: 2px solid #2d3436; text-transform: uppercase;">
                                    2. Set Your Password &rarr;
                                </a>
                            </div>
                        @endif

                        <p style="font-size: 12px; color: #636e72; text-align: center; line-height: 1.5;">
                            Verification link:<br>
                            <span style="text-decoration: underline; word-break: break-all;">{{ $verificationUrl }}</span>
                            @if(! empty($setupPasswordUrl))
                                <br><br>
                                Set password link (if expired, use "Forgot Password" on the login page):<br>
                                <span style="text-decoration: underline; word-break: break-all;">{{ $setupPasswordUrl }}</span>
                            @endif
                        </p>
                    </div>

                    <div style="background-color: #2d3436; color: #dfe6e9; padding: 15px; text-align: center; font-size: 11px;">
                        <p style="margin: 0 0 5px 0;">This is an automated system message. Please do not reply.</p>
                        <p style="margin: 0;">&copy; {{ date('Y') }} SmartEnroll.v2 System. All Rights Reserved.</p>
                    </div>

                </div>
            </td>
        </tr>
    </table>

</body>
</html>