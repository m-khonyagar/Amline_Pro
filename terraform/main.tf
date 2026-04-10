terraform {
  required_version = ">= 1.5"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  backend "s3" {
    bucket = "amline-terraform-state"
    key    = "prod/terraform.tfstate"
    region = "eu-central-1"
  }
}

provider "aws" {
  region = var.aws_region
}

# ─── Variables ────────────────────────────────────────────────────────────────

variable "aws_region"   { default = "eu-central-1" }
variable "db_password"  { sensitive = true }
variable "environment"  { default = "production" }

# ─── VPC ──────────────────────────────────────────────────────────────────────

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  name = "amline-vpc"
  cidr = "10.0.0.0/16"

  azs             = ["eu-central-1a", "eu-central-1b", "eu-central-1c"]
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]

  enable_nat_gateway = true
  single_nat_gateway = false

  tags = { Environment = var.environment, Project = "amline" }
}

# ─── EKS ──────────────────────────────────────────────────────────────────────

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"

  cluster_name    = "amline-cluster"
  cluster_version = "1.29"

  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnets

  eks_managed_node_groups = {
    general = {
      instance_types = ["t3.medium"]
      min_size       = 2
      max_size       = 10
      desired_size   = 3
    }
  }

  tags = { Environment = var.environment }
}

# ─── RDS Aurora PostgreSQL ────────────────────────────────────────────────────

resource "aws_rds_cluster" "amline" {
  cluster_identifier = "amline-postgres"
  engine             = "aurora-postgresql"
  engine_version     = "15.4"
  database_name      = "amline_db"
  master_username    = "amline"
  master_password    = var.db_password

  db_subnet_group_name   = aws_db_subnet_group.amline.name
  vpc_security_group_ids = [aws_security_group.rds.id]

  serverlessv2_scaling_configuration {
    min_capacity = 0.5
    max_capacity = 8
  }

  backup_retention_period = 7
  skip_final_snapshot     = false
  final_snapshot_identifier = "amline-final-snapshot"

  tags = { Environment = var.environment }
}

resource "aws_rds_cluster_instance" "amline" {
  count              = 2
  identifier         = "amline-postgres-${count.index}"
  cluster_identifier = aws_rds_cluster.amline.id
  instance_class     = "db.serverless"
  engine             = aws_rds_cluster.amline.engine
  engine_version     = aws_rds_cluster.amline.engine_version
}

resource "aws_db_subnet_group" "amline" {
  name       = "amline-db-subnet"
  subnet_ids = module.vpc.private_subnets
}

# ─── ElastiCache Redis ────────────────────────────────────────────────────────

resource "aws_elasticache_replication_group" "amline" {
  replication_group_id = "amline-redis"
  description          = "Amline Redis cluster"

  node_type            = "cache.t3.micro"
  num_cache_clusters   = 2
  parameter_group_name = "default.redis7"
  port                 = 6379

  subnet_group_name  = aws_elasticache_subnet_group.amline.name
  security_group_ids = [aws_security_group.redis.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true

  tags = { Environment = var.environment }
}

resource "aws_elasticache_subnet_group" "amline" {
  name       = "amline-redis-subnet"
  subnet_ids = module.vpc.private_subnets
}

# ─── Security Groups ──────────────────────────────────────────────────────────

resource "aws_security_group" "rds" {
  name   = "amline-rds-sg"
  vpc_id = module.vpc.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [module.eks.node_security_group_id]
  }
}

resource "aws_security_group" "redis" {
  name   = "amline-redis-sg"
  vpc_id = module.vpc.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [module.eks.node_security_group_id]
  }
}

# ─── Outputs ──────────────────────────────────────────────────────────────────

output "eks_cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "rds_endpoint" {
  value     = aws_rds_cluster.amline.endpoint
  sensitive = true
}

output "redis_endpoint" {
  value     = aws_elasticache_replication_group.amline.primary_endpoint_address
  sensitive = true
}
