#!/usr/bin/env bash
set -euo pipefail

AWS_REGION="${AWS_REGION:-us-east-1}"
AWS_ACCOUNT_ID="${AWS_ACCOUNT_ID:?Set AWS_ACCOUNT_ID before running}"
TAG="${IMAGE_TAG:-latest}"
ECR_BASE="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

echo "[1/4] Authenticating with Amazon ECR (${ECR_BASE})..."
aws ecr get-login-password --region "${AWS_REGION}" | docker login --username AWS --password-stdin "${ECR_BASE}"

echo "[2/4] Ensuring ECR repositories exist..."
aws ecr describe-repositories --repository-names kkbets-backend --region "${AWS_REGION}" >/dev/null 2>&1 || \
  aws ecr create-repository --repository-name kkbets-backend --image-scanning-configuration scanOnPush=true --region "${AWS_REGION}"
aws ecr describe-repositories --repository-names kkbets-frontend --region "${AWS_REGION}" >/dev/null 2>&1 || \
  aws ecr create-repository --repository-name kkbets-frontend --image-scanning-configuration scanOnPush=true --region "${AWS_REGION}"

echo "[3/4] Building & pushing backend image..."
docker build -f docker/backend.Dockerfile -t "${ECR_BASE}/kkbets-backend:${TAG}" .
docker push "${ECR_BASE}/kkbets-backend:${TAG}"

echo "[4/4] Building & pushing frontend image..."
docker build -f docker/frontend.Dockerfile -t "${ECR_BASE}/kkbets-frontend:${TAG}" .
docker push "${ECR_BASE}/kkbets-frontend:${TAG}"

echo "Done! Images pushed to ECR with tag '${TAG}'."
