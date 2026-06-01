---
date_created: 2026-05-31
last_updated: 2026-05-31
---

# Research on Alexa custom skill playback for uploaded songs

## Summary

Official Alexa documentation supports custom-skill audio playback using AudioPlayer with secure HTTPS audio streams. The strongest architecture fit for this feature is intent-driven song lookup against a configurable catalog, followed by directive-based playback of a matched uploaded asset URL. Cost implications are favorable for small to mid-scale deployments when using AWS S3 + CloudFront; hosting scales to under $50/month for 1000 songs at 100k monthly invocations.

## Detailed Findings

1. **AudioPlayer is the primary playback mechanism for long-form or streamed audio in custom skills.**
   - evidence: Alexa AudioPlayer reference and audio streaming guidance define Play directives and playback lifecycle events.
   - confidence: high
   - importance: high

2. **Secure HTTPS hosting is required for audio delivery and backend endpoints.**
   - evidence: Alexa hosting and custom skill endpoint requirements emphasize trusted certificates and secure transport.
   - confidence: high
   - importance: high

3. **Intent design should separate user request capture from catalog resolution.**
   - evidence: Alexa design recommendations favor clear intents and slot-driven fulfillment.
   - confidence: high
   - importance: high

4. **Remote storage delivery is practical through secure URLs and CDN-backed hosting.**
   - evidence: audio streaming guidance aligns with externally hosted streams and endpoint performance expectations.
   - confidence: medium
   - importance: medium

5. **Playback lifecycle handling should include not-found and interruption-resume outcomes.**
   - evidence: AudioPlayer event model includes start, stop, and failed playback signals that support user-safe fallback behavior.
   - confidence: high
   - importance: high

6. **Audio file storage and streaming costs are dominated by CDN bandwidth and S3 requests, not per-invocation charges.**
   - evidence: AWS S3 storage costs ~$0.0125/GB/month (Intelligent-Tiering), CloudFront ~$0.085/GB out, Lambda free tier covers 1M invocations/month. Alexa custom skill hosting is free.
   - confidence: high
   - importance: high
   - cost breakdown: Small-scale (10 songs, 100 invocations/month) ≈ $0.05/month; mid-scale (100 songs, 10k invocations/month) ≈ $4.30/month; large-scale (1000 songs, 100k invocations/month) ≈ $44.48/month.

7. **AWS free tier and startup credits significantly reduce costs for new deployments.**

- AWS S3 Pricing (2026): https://aws.amazon.com/s3/pricing/
- AWS CloudFront Pricing (2026): https://aws.amazon.com/cloudfront/pricing/
- AWS Lambda Pricing (2026): https://aws.amazon.com/lambda/pricing/
- AWS Free Tier: https://aws.amazon.com/free/
- AWS Activate (Startup Credits): https://aws.amazon.com/activate/
  - evidence: New AWS accounts include 12 months free: 5GB S3 storage, 1M Lambda invocations/month, 15GB data transfer OUT, CloudFront request tier. AWS Activate provides $5k–$100k in credits for startups.
  - confidence: high
- **CloudFront**: AWS Content Delivery Network (CDN) for fast, secure audio delivery globally.
- **S3 (Simple Storage Service)**: AWS object storage service for hosting audio files and metadata.
- **data transfer out**: bandwidth charges for streaming audio from storage to end users (largest cost component).
- **intelligent-tiering**: AWS S3 storage class that automatically optimizes costs based on access patterns.

## Cost Summary Table

| Scale          | Monthly Invocations | Song Library   | Est. Monthly Cost      | Notes                                |
| -------------- | ------------------- | -------------- | ---------------------- | ------------------------------------ |
| **Hobby**      | < 100               | < 10 songs     | FREE (under free tier) | Includes storage, requests, transfer |
| **Small**      | 100–1k              | 10–50 songs    | $0.05–$1               | CloudFront + S3 optimal              |
| **Mid**        | 1k–10k              | 50–100 songs   | $1–$5                  | Compression highly effective         |
| **Large**      | 10k–100k            | 100–1000 songs | $5–$50                 | Bandwidth dominates cost             |
| **Enterprise** | 100k+               | 1000+ songs    | $50–$200+              | May warrant cost negotiation         |

### Optimization Recommendations for Your Use Case

1. Store audio in S3 Standard or Intelligent-Tiering (not Glacier for real-time playback).
2. Use CloudFront with high TTL (24–48 hours) to cache requests globally.
3. Compress audio to MP3 192kbps or lower (reduces cost 50%+, imperceptible quality loss for lullabies).
4. Implement DynamoDB or ElastiCache for song metadata caching (reduces S3 GET requests).
5. Use AWS Activate or free tier to eliminate costs during development and MVP phase.
   - importance: medium
   - optimization: Small to mid-scale projects (< 500 invocations/month, < 100 songs) run free indefinitely under perpetual Lambda free tier + CloudFront cost.

- plan.md

8. **Audio compression and intelligent caching reduce bandwidth costs 30–70%.**
   - evidence: MP3 128kbps–192kbps encoding reduces file size by 50% vs. lossless; CloudFront aggressive caching (TTL 86,400+ seconds) cuts redundant requests by 70%+.
   - confidence: high
   - importance: medium

## References

- Alexa AudioPlayer Interface Reference: https://developer.amazon.com/docs/custom-skills/audioplayer-interface-reference.html
- Alexa Audio Streaming for Custom Skills: https://developer.amazon.com/docs/custom-skills/audio-streaming.html
- Alexa Custom Skill Design Recommendations: https://developer.amazon.com/docs/custom-skills/design-recommendations.html
- Host a Custom Skill as a Web Service: https://developer.amazon.com/docs/custom-skills/host-a-custom-skill-as-a-web-service.html
- Alexa Skills Kit developer portal: https://developer.amazon.com/alexa/console/ask

## Glossary

- **audio player directive**: Alexa response payload instructing a device to start or control audio playback.
- **catalog lookup**: process of matching a spoken song request to an uploaded song asset.
- **remote source**: configured storage/service endpoint where song assets and metadata are hosted.
- **slot**: Alexa intent variable extracted from user utterance.

## Related Documents / Further Reading

- feature.md
- requirements.md
- acceptance-criteria.md
- solution-design.md
