# Gmail import

A freelancer connects Gmail, picks one email and BriefReady fills in the client's message.

The option is hidden until the site owner sets it up. That needs a Google account and about ten minutes.

## Set it up

1. Open [console.cloud.google.com](https://console.cloud.google.com) and make a project called BriefReady.
2. Search for **Gmail API** and select **Enable**.
3. Open **Google Auth Platform**. Fill in the app name and your email, and choose **External**.
4. Under **Data access**, add the scope `https://www.googleapis.com/auth/gmail.readonly`.
5. Under **Audience**, stay in **Testing** and add the Gmail address of each person who will use it.
6. Under **Clients**, create a **Web application** client. Add this exact redirect URI, with the last slash: `https://briefready-vercel-ten.vercel.app/`
7. In Vercel, open the project's **Settings > Environment Variables**. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy.

Keep the client secret out of chats, screenshots and the code.

## Limits

- In Testing, only the addresses you add can connect, up to 100. Google shows them a warning first, and they connect again after seven days.
- Opening it to everyone needs Google's review, because reading email is a restricted permission.

## What happens to the email

- Access is read only, and Google shows its own sign-in window.
- The server swaps Google's one-time code for a short-lived key and passes it to the browser. It does not store or log either one.
- The browser reads Gmail directly, so emails never pass through the BriefReady server.
- The key stays in memory and is forgotten when the page closes. **Disconnect Gmail** also cancels it at Google.
- The email you choose becomes part of the project and is saved like any pasted message.
