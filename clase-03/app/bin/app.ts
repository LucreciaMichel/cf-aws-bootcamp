#!/usr/bin/env node
import { App, Tags } from "aws-cdk-lib";
import { StudyNotesClass3Stack } from "../lib/studynotes-stack.js";

const app = new App();

const stack = new StudyNotesClass3Stack(app, "StudyNotesClass3", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: "StudyNotes - Clase 3: endpoint /health desplegado con ayuda de un agente",
});

// Etiquetas: permiten filtrar costos y recursos del bootcamp en Billing y en la consola.
Tags.of(stack).add("project", "studynotes");
Tags.of(stack).add("bootcamp", "cf-aws-2026");
Tags.of(stack).add("class", "3");
