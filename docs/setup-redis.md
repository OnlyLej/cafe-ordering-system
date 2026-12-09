# Setup Redis rate limiting

## Purpose
Configure shared rate limiting for Vercel's multiple serverless instances.

## Prerequisites
An Upstash account and permission to create a Redis database.

## Steps
1. Open Upstash Console → **Redis → Create database**.
2. Choose a region close to the Vercel function region (Singapore is suitable for Manila traffic).
3. Copy **REST URL** and **REST Token**.
4. Add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to Vercel Preview and Production settings.
5. Redeploy.
6. Exercise reservation creation repeatedly from one IP and verify the API eventually returns `{error:{code:"RATE_LIMITED"}}`.

The checked-in fallback limiter is process-local. It protects a single dev process but cannot enforce one limit across every Vercel instance. Upgrade the limiter implementation to Upstash before a busy launch.

## Expected result
Rate-limit counters are shared across serverless instances.

## Troubleshooting
A missing token should not be exposed to the browser. If rate limiting stops working, confirm variables are server-side and inspect Vercel function logs.
