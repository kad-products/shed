resource "github_repository_environment" "github_pages" {
  repository  = var.repo_name
  environment = "github-pages"

  deployment_branch_policy {
    protected_branches     = false
    custom_branch_policies = true
  }
}

resource "github_repository_environment_deployment_policy" "github_pages_main" {
  repository     = var.repo_name
  environment    = github_repository_environment.github_pages.environment
  branch_pattern = "main"
}

resource "github_repository_pages" "pages" {
  repository = var.repo_name
  build_type = "workflow"
}