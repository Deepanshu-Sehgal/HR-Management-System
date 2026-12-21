terraform {
  required_version = ">= 1.6"
  required_providers {
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.36.0"
    }
  }
}

variable "context" {
  type        = string
  description = "Kubeconfig context of the local sandbox cluster"
  validation {
    condition     = length(trimspace(var.context)) > 0
    error_message = "Specify the target cluster context."
  }
}

provider "kubernetes" {
  config_path    = pathexpand("~/.kube/config")
  config_context = var.context
}

resource "kubernetes_manifest" "leave_demo" {
  manifest = yamldecode(file("${path.module}/deployment.yaml"))
}
