# Alexa Account Setup and Practical Lessons

This document is the onboarding and troubleshooting guide for setting up the Persian melody Alexa skill end-to-end, especially if you are new to Alexa Developer Console.

It includes:

- How to set up your Alexa developer account
- How to wire your skill to AWS Lambda
- The exact interface/model settings needed for audio playback
- Real issues encountered during this project and how they were fixed

---

## 1. Quick Success Checklist

Use this checklist for a first successful test:

1. You can sign in to https://developer.amazon.com/alexa/console/ask
2. Skill is created as a Custom skill
3. Invocation name is set (for example: persian melody)
4. Endpoint is set to the deployed Lambda ARN in us-east-1
5. Audio Player interface is enabled
6. Interaction model is built successfully after changes
7. Test mode is set to Development
8. Lambda returns valid AudioPlayer directives for play/resume and AudioPlayer.Stop for stop/pause

---

## 2. Set Up the Alexa Developer Account

If you have never created one before:

1. Go to https://developer.amazon.com
2. Sign in with your Amazon account (or create one)
3. Complete the developer profile prompts
4. Accept terms and required agreements
5. Open Alexa Developer Console:
   - https://developer.amazon.com/alexa/console/ask

Recommended for fewer integration issues:

- Use the same account for skill development and simulator testing.

---

## 3. Create the Skill in Alexa Console

1. Click Create Skill
2. Enter a name (example: Persian melody)
3. Primary locale: English (US) for this test flow
4. Experience: Custom
5. Model: Custom
6. Hosting: Provision your own
7. Click Create Skill

---

## 4. Configure the Interaction Model (Minimum Required)

### Invocation name

Set invocation name to:

- persian melody

### Required intents

- PlaySongIntent
- AMAZON.HelpIntent
- AMAZON.CancelIntent
- AMAZON.StopIntent
- AMAZON.PauseIntent
- AMAZON.ResumeIntent
- AMAZON.NavigateHomeIntent (optional)

### PlaySongIntent slot

- Slot name: songTitle
- Slot type: AMAZON.SearchQuery

### PlaySongIntent sample utterances

- play {songTitle}
- play song {songTitle}
- play the song {songTitle}
- start {songTitle}
- put on {songTitle}

After any model change:

1. Save Model
2. Build Model

---

## 5. Configure the Lambda Endpoint

In Alexa console:

1. Build > Endpoint
2. Choose AWS Lambda ARN
3. Paste Lambda ARN in Default Region (us-east-1)
4. Save Endpoints

If Lambda is in us-east-1, use the ARN for that region.

---

## 6. Enable the Audio Player Interface (Critical)

This is required for AudioPlayer.Play and AudioPlayer.Stop directives.

1. Build > Interfaces
2. Toggle Audio Player to ON
3. Save Interfaces
4. Build Model again

If this is not enabled, Alexa rejects playback directives with an Invalid Directive style error.

---

## 7. Test Flow in Alexa Simulator

1. Open Test tab
2. Set testing mode to Development
3. Run this sequence:
   - open persian melody
   - play sleep time
   - stop (or pause)
   - continue (or resume)

Expected behavior:

- play: audio starts
- stop/pause: playback stops cleanly
- continue/resume: playback resumes from saved offset

---

## 8. Real Issues Encountered and Fixes

These were encountered in this project and fixed.

### Issue A: Skill says "There was a problem with the requested skill's response" after play

Cause:

- Skill response format/directive contract did not match Alexa requirements.

Fix:

- Ensure AudioPlayer directives are returned in a valid response shape.
- Do not include shouldEndSession alongside AudioPlayer.Play.

### Issue B: Invalid Directive says AudioPlayer interface not declared

Cause:

- Audio Player interface was not enabled in console.

Fix:

- Build > Interfaces > Audio Player ON
- Save Interfaces
- Build Model

### Issue C: "stop" produced unexpected error while audio was playing

Cause:

- Alexa sent AMAZON.PauseIntent, but only Cancel/Stop were handled.

Fix:

- Handle AMAZON.PauseIntent and return AudioPlayer.Stop.

### Issue D: "continue" or "resume" produced unexpected error

Cause:

- AMAZON.ResumeIntent was not handled.

Fix:

- Handle AMAZON.ResumeIntent.
- Read AudioPlayer token + offset from request context.
- Re-emit AudioPlayer.Play with the same track and offset.

### Issue E: Song name seemed correct but did not match

Cause:

- Launch prompt example did not exist in current test catalog.

Fix:

- Either use catalog titles exactly (Sleep Time, Happy Morning), or add aliases/catalog entries.

### Issue F: AWS CLI invoke payload errors in local tests

Cause:

- AWS CLI v2 expects binary-format mode for JSON payload file input.

Fix:

- Add:
  --cli-binary-format raw-in-base64-out

to aws lambda invoke commands.

### Issue G: Skill works in simulator but not on Echo Dot or Alexa app

#### Root Cause

The Alexa skill was built and tested successfully in the Developer Console, and the skill appeared under **Your Skills → Dev** in the Alexa app. However, invoking it on an Echo Dot or through the Alexa app resulted in:

> "I'm not sure how to help with that."

The issue was a **locale/language mismatch**:

- The skill's interaction model was built for **English (US)**.
- The Echo Dot and Alexa app were configured for **English (Australia)**.

Development skills are locale-specific. Alexa only routes an invocation to a skill if the device language matches a locale that the skill supports.

#### Symptoms

- ✅ Skill worked in the Developer Console simulator.
- ✅ Invocation name was correct.
- ✅ Testing was enabled.
- ✅ Same Amazon account was used.
- ✅ Skill appeared under **Dev Skills**.
- ❌ Echo Dot could not invoke the skill.
- ❌ Alexa app could not invoke the skill.

#### Fix

Either:

1. Change the Echo/Alexa app language to match the skill locale (e.g., **English (US)**), **or**
2. Add and build an **English (AU)** locale for the skill.

Once the device language matched a locale supported by the skill, Alexa was able to invoke the development skill normally.

#### Lesson Learned

When a development skill works in the simulator but not on real devices, always verify that:

- The device language/locale matches one of the skill's configured locales.
- Not just the Amazon account and testing settings.

This can look like an invocation problem even though the skill itself is working correctly.

---

## 9. Recommended Operational Workflow

Use this order to reduce debugging time:

1. Update code
2. Run tests locally (npm test)
3. Rebuild deployment zip with production dependencies
4. Update Lambda code
5. Wait for function-updated
6. Invoke Lambda with known test events
7. Build model again in Alexa console if interaction/interface changed
8. Test in simulator

---

## 10. Practical Debugging Checklist

When simulator fails:

1. Open Skill Debugger payload in Alexa console
2. Check request type and intent name actually received
3. Verify whether request was IntentRequest, AudioPlayer event, or SessionEndedRequest
4. Inspect error details (INVALID_RESPONSE, Invalid Directive, etc.)
5. Check Lambda logs:

```bash
aws logs tail "/aws/lambda/persian-melody-skill-test" --since 10m --region us-east-1
```

6. Confirm endpoint ARN and region are still correct
7. Confirm Audio Player interface is ON
8. Rebuild model after interface or intent changes

---

## 11. New-Developer Notes

If you are new to Alexa skills, remember:

- Console settings and backend code both matter; a valid backend can still fail if interface flags are wrong.
- Any change to intents/interfaces requires Save + Build Model.
- Audio controls can arrive as Pause/Resume intents while audio is in progress.
- Always test with realistic request context (AudioPlayer token, offset) for resume behavior.

---

## 12. Reference Values Used in Test Environment

- Region: us-east-1
- Function name: persian-melody-skill-test
- Catalog source: S3
- Sample catalog key: catalog.json
- Invocation name: persian melody

Keep these aligned across Lambda config, interaction model, and simulator prompts.
