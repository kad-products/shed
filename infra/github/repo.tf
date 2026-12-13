module "repo" {
  source = "github.com/arsdehnel/automation//open-tofu/modules/github-repo?ref=main"

  repo_name        = var.repo_name
  repo_description = "Shared utilities for RedwoodSDK apps"
  is_product       = false
  required_checks = [
    "Lint Commits / lint-commits",
    "Verify Changes / lint-code",
    "Verify Changes / run-tests",
    "plan-github-setup / plan-open-tofu",
    "Create Release Dry Run / create-release-dry-run",
  ]
}
