---
status: Ready
date_created: 2026-06-02
last_updated: 2026-06-02
---

# Feature: Alexa Song Search with Paged Results

## Overview

Allow users to search the Persian melody catalog by keyword and hear matching songs in spoken pages of five results at a time.

## Background

Users may not remember exact song titles, but they often remember a word from the title or theme. A keyword search flow lets users discover songs through voice, while pagination keeps Alexa responses short and understandable.

## Feature Details

- The user invokes the skill and asks to search for songs using a keyword.
- The skill routes the request to a dedicated search intent and extracts the keyword.
- The skill searches the configured catalog for songs matching the keyword.
- The skill reads the first page of up to five matching songs to the user.
- If more than five matches exist, the skill asks whether the user wants the next page.
- If the user asks for the next page, the skill reads the next five songs.
- The paging loop continues until either:
  - the user says stop/cancel, or
  - there are no more results.
- If five or fewer total matches exist, the skill does not ask for a next page.
- If there are no matches, the skill returns a clear no-results response.

## References

- https://developer.amazon.com/docs/custom-skills/define-the-dialog-to-collect-and-confirm-required-information.html
- https://developer.amazon.com/docs/custom-skills/request-and-response-json-reference.html
- ../../product-overview.md
- ../../product-glossary.md
