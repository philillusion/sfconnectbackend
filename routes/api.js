import express from "express";
import * as controller from "../controllers/Controller.js";
import * as settingsController from "../controllers/SettingsController.js";

const router = express.Router();

const resources = ["accounts", "contacts", "leads", "deals", "cases"];

resources.forEach((resource) => {
  router.get(`/${resource}`, (req, res) => controller.list(req, res, resource));
  router.post(`/${resource}`, (req, res) =>
    controller.create(req, res, resource)
  );
  router.get(`/${resource}/:id`, (req, res) =>
    controller.get(req, res, resource)
  );
  router.put(`/${resource}/:id`, (req, res) =>
    controller.update(req, res, resource)
  );
  router.delete(`/${resource}/:id`, (req, res) =>
    controller.remove(req, res, resource)
  );
});

router.get("/analytics", controller.analytics);

// Settings & OAuth
router.get("/settings", settingsController.getSettings);
router.post("/settings/connect", settingsController.connect);
router.post("/settings/disconnect", settingsController.disconnect);
router.get("/oauth/callback", settingsController.callback);

export default router;
