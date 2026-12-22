/** Invented support tickets, so a visitor can try the whole flow without data. */
export const SAMPLE = {
  title: "Route support tickets",
  instructions: "Read the ticket and answer with one label: billing, bug, account or feature.",
  csv: `ticket,label
I was charged twice this month,billing
Please refund my last invoice,billing
Why did my bill go up to $40?,billing
The receipt has the wrong company name,billing
Can I pay by bank transfer instead of card?,billing
My card was declined but I was still charged,billing
I need a VAT invoice for November,billing
We cancelled in March and are still paying,billing
Is there a discount if we pay yearly?,billing
The invoice total doesn't match our seats,billing
Payment failed three times today,billing
How do I update the credit card on file?,billing
The app crashes when I open a large file,bug
Export gives me an empty CSV,bug
Search returns nothing since yesterday,bug
The page is blank in Safari,bug
Notifications arrive twice,bug
I see error 500 when I save,bug
Dates are shown in the wrong time zone,bug
The upload is stuck at 99%,bug
Dark mode makes the text unreadable,bug
The mobile app freezes on launch,bug
Charts don't load after the update,bug
The save button does nothing,bug
I can't log in with my new password,account
How do I change the email on my profile?,account
Please delete my user and all my data,account
My colleague left and I need to remove them,account
I never got the reset password email,account
Make Dana an admin of our workspace,account
I'm locked out after too many attempts,account
How do I turn on two-factor login?,account
We merged companies and need one workspace,account
The invite link for my teammate expired,account
Someone signed in to my profile from abroad,account
I want to transfer ownership to my manager,account
Could you add a calendar view?,feature
It would be great to export to PDF,feature
Do you plan to support Slack?,feature
Please add keyboard shortcuts,feature
I'd love to set reminders on tasks,feature
Can you let us customise the colours?,feature
We need an API for creating projects,feature
An offline mode would help on flights,feature
Is there any way to tag several items at once? If not please add it,feature
Wish I could pin my favourite boards,feature
Support for French would help our team,feature
Any plans for a Linux version?,feature`,
};
