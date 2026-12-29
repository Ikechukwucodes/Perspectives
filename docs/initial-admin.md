# Create the initial administrator

The administrator dashboard and review API are already part of PERSPECTIVES.
The first administrator is created through the one-time bootstrap endpoint;
there is no public administrator registration form.

## 1. Configure a private bootstrap key

In the repository root `.env` file, set `ADMIN_BOOTSTRAP_KEY` to a private
random value with at least 16 characters. Keep `.env` out of Git. Do not paste
the key into chat or commit it.

## 2. Start the API

From the repository root PowerShell window:

```powershell
npm run dev:api
```

Wait until the API reports that MongoDB is connected and is listening on port
4000. Keep this window open.

## 3. Create the first administrator

Open a second PowerShell window at the repository root and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
./scripts/bootstrap-admin.ps1
```

Enter the administrator name and email. The script asks for the bootstrap key
and new password using secure prompts, so they are not echoed in the terminal.
The script sends the request to the local API and does not print credentials.
The bootstrap endpoint refuses to create another administrator after one
already exists.

## 4. Sign in and review applications

Sign in with the new administrator email and password at
`http://localhost:5174/login`, then open
`http://localhost:5174/admin/dashboard`. The verification queue is at
`http://localhost:5174/admin/verification`.

Open an application to inspect its professional information and documents.
Use the administrator decision controls to approve, reject, suspend, or request
more information. Each decision is protected by backend role checks and written
to the audit log. Only approved (`verified`) psychologists appear in the public
directory.
