module "repo" {
  source = "github.com/kad-products/platform//open-tofu/modules/github-repo?ref=v1.9.0"

  repo_name        = var.repo_name
  repo_description = "Shared utilities for our apps"
  is_product       = false
  required_checks = [
    "plan-github-setup" / "plan-open-tofu",
    "run-tests" / "run-tests",
    "lint-code" / "lint-code",
    "lint-commits" / "lint-commits",
  ]
}
