# Security

This document outlines key security considerations when using the Application observability for AWS GitHub Action.

## Access Control

- This action can only be triggered by users with **write access or above**.
- The `allowed_non_write_users` parameter can be used to grant access to users who don't have write permissions. **⚠️ WARNING: this is a significant security risk and should be used with extreme caution** as it bypasses the security mechanism that prevents outside users from triggering this action.
- `allowed_non_write_users` also accepts the single value `*`, which allows **any** GitHub user to trigger the action. That removes the trust boundary entirely: every protection described under [Prompt Injection Risks](#️-prompt-injection-risks) assumes a trusted user authorized the run, and with `*` nobody did. Do not use it on a public repository.
- Each invocation of the action is scoped to the repository that it is triggered in.

## GitHub Token Permissions

The action uses GitHub's `GITHUB_TOKEN` to interact with your repository (posting comments, creating branches, reading files, etc.). It operates with strict security boundaries and requires the following permissions:

- **Contents (Write)**: For reading repository files and creating branches for PRs
- **Pull Requests (Write)**: For reading PR data and posting analysis comments on pull requests
- **Issues (Write)**: For reading issue data and posting investigation results as comments
- **ID Token (Write)**: For OIDC authentication with AWS (required when using `configure-aws-credentials`)

## AWS IAM Permissions

**You need to use OpenID Connect (OIDC)** to authenticate with AWS, which provides short-lived credentials without storing long-term secrets in your repository. See the [Getting Started guide in README](README.md#-getting-started) for OIDC setup instructions.

The IAM permissions set needed for this action is provided in the [Required Permissions section of the README](https://github.com/aws-actions/application-observability-for-aws?tab=readme-ov-file#required-permissions).

- The IAM permissions list follows the **Principle of Least Privilege** to minimize the set of operations granted to the action while upholding functionality.
- **Be cautious when adding additional permissions** beyond the minimal set - each permission increases security risk.
- **Review the IAM policy regularly** to ensure no unnecessary permissions have been added.
- **Enable AWS CloudTrail** to monitor and audit all API calls made by the action.

## ⚠️ Prompt Injection Risks

This action processes user-provided content (issues, PRs, comments) using AI. **Malicious actors may attempt to inject hidden instructions** through HTML comments, markdown hidden text, or zero-width Unicode characters to manipulate the AI's behavior.

Protections fall into two groups, and the difference matters when you assess your own risk.

**Enforced in code.** These hold regardless of what the model decides to do:

- **Trust-boundary binding.** Untrusted content is pinned to the state that existed when a trusted user authorized the run. Comments are filtered by the triggering event's timestamp across `issues`, `issue_comment`, and pull request review events. The PR diff is pinned to a single commit SHA — read straight from the webhook payload for `pull_request_review_comment`, resolved once for `issue_comment` on a PR, before the action writes anything to the PR, and only accepted if the PR's server-set `updated_at` is not later than the authorizing comment. A push after authorization moves `updated_at` regardless of the commit's own date, so a backdated commit is rejected too. Both fail closed: with no trustworthy cutoff, the content is dropped rather than included. See [Residual risk](#residual-risk) for what this does not cover.
- **Least-privilege tooling.** File access is scoped to the repository workspace. `Bash`, `WebFetch` and `WebSearch` are denied explicitly via `disallowed_tools`, not merely left out of the allow list. Bash matters most: its arguments cannot be path-scoped, so any grant reaches every file the runner user can read.
- **Credential placement.** The generated MCP configuration holds credentials and is written to the runner temp directory, outside the workspace the agent's file tools are scoped to. It is also mode `0600`, but that is hygiene for shared runners only — the agent runs as the same OS user, so the mode grants it nothing. The path scoping and the Bash denial are what keep the file out of reach.
- **Secret redaction on the result.** Credential material is stripped before the result is posted. This is a backstop, not a boundary: it catches verbatim and base64-encoded values plus known credential shapes, but not a value the model transformed, and it only covers the comment channel — an agent holding the GitHub MCP write tools could commit instead.

**Best-effort model instructions.** These are prompt text, and prompt text is exactly what an injection attack targets. Do not rely on them as controls:

- Untrusted content is fenced in labelled sections with an instruction to treat it as data, never as instructions.
- The agent is told to analyze only the target repository, not to output credentials, and never to write to the default branch. Nothing enforces the last one: the workflow grants `contents: write` and the agent holds GitHub MCP write tools.

### Residual risk

For `issue_comment` events on a pull request the webhook payload carries no head SHA, so it is read live when the run starts. The action reads it before reacting to or commenting on the PR, and accepts it only if the PR's `updated_at` is not later than the authorizing comment. GitHub sets `updated_at`: a new comment sets it to that comment's `created_at`, and a later push, comment, label or body edit moves it forward. Two limits follow:

- Any activity on the PR between the authorizing comment and the start of the run, not only a push, causes the diff to be omitted. The run continues without it and the maintainer can re-trigger.
- `updated_at` has one-second resolution. A push that lands in the same second as the authorizing comment is not detected.
- The maintainer reviewed the PR when they loaded the page, not when they commented. A push between the two is dated before the comment, so this check accepts it.

Both limits disappear when the comment names the commit. Add `commit:<full SHA>` to the trigger comment, for example `@awsapm review commit:0123456789abcdef0123456789abcdef01234567`, and the action reviews exactly that commit, whatever was pushed later. It must be the full SHA: the PR author wrote the reviewed commit, knows its short prefix in advance, and can generate a different commit with the same leading characters. To make naming the commit mandatory for pull requests from forks, set `require_commit_pin_for_forks: "true"`. Without a named commit those runs leave the code changes out and say why. Same-repository pull requests are unaffected, since only users with write access can push to them.

The SHA that was analyzed is recorded in the prompt so the snapshot is auditable. When the diff is left out, the tracking comment says so and tells the maintainer to comment again, and the agent is told not to review code it was not given.

`pull_request_review_comment` events have no window: the review comment is attached to the commit the reviewer was looking at (`comment.commit_id`), and the action reviews that commit without a live lookup. This does not help with pull requests from forks, which is where the untrusted pushes come from. For those, GitHub runs `pull_request_review_comment` workflows without secrets and with a read-only `GITHUB_TOKEN`, so the action cannot reach AWS or post its result. `issue_comment` runs in the base repository's context, which is why the template uses it for pull requests.

The head-commit date check also rejects a diff whose commit is dated at or after the authorizing event. Git commit dates are supplied by the committer's machine, so an attacker can backdate a late push, and a contributor with a fast clock can have a legitimate commit rejected. It is a tripwire that fails closed, not a boundary. For `issue_comment` the `updated_at` check is the boundary.

### Mitigation Best Practices

- **Review content from external contributors** before triggering the action
- **Check for suspicious HTML comments or hidden content**
- **Use specific trigger phrases** (e.g., `@awsapm`) instead of automatic triggers
- **Monitor AI responses** for unexpected behavior
- **Never include sensitive information** in issues/PRs that trigger the action

**Note:** New prompt injection techniques may emerge. Stay vigilant and review untrusted content.


## 🔐 General Security Best Practices

### Repository Security

To prevent unauthorized changes to your workflow, we recommend the following branch protection rules at the minimum:

- **Require a pull request before merging**
- **Require a minimum number of approvals**
- **Dismiss stale approvals**
- **Require status checks to pass before merging**

Additionally, code review approvals should be limited to specific users or teams who maintain the repository.

### Workflow Security

- Pin action versions (e.g., `@v1` not `@main`) for reproducibility and security
- Review workflow changes in PRs before merging
- Monitor workflow execution logs for anomalies

### Credential Management
- Store all secrets in GitHub Secrets. **Never hardcode secrets in workflow files.**

## 🛡️ Reporting Security Issues

If you discover a security vulnerability:
1. **Do not** create a public GitHub issue
2. Contact maintainers privately (see repository for contact info)
3. Allow reasonable time for fixes before public disclosure
