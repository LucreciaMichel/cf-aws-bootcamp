#!/usr/bin/env node
import { App, Tags } from "aws-cdk-lib";
import { StudyNotesClass5Stack } from "../lib/studynotes-stack.js";

const app = new App();

const stack = new StudyNotesClass5Stack(app, "StudyNotesClass5", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: "StudyNotes - Clase 5: API HTTP + DynamoDB (notes) + S3 (attachments)",
});

Tags.of(stack).add("project", "studynotes");
Tags.of(stack).add("bootcamp", "cf-aws-2026");
Tags.of(stack).add("class", "5");
