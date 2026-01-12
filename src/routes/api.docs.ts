/**
 * @swagger
 * /api/test-auth:
 *   post:
 *     summary: Test authentication configuration (CORS, cookies, sessions)
 *     tags: [Testing]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - url
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *                 description: Target URL to test
 *     responses:
 *       200:
 *         description: Test results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 cors:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       enum: [ok, warning, broken]
 *                     details:
 *                       type: string
 *                     fix:
 *                       type: string
 *                 cookies:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       enum: [ok, warning, broken]
 *                     details:
 *                       type: string
 *                     fix:
 *                       type: string
 *                 session:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       enum: [ok, warning, broken]
 *                     details:
 *                       type: string
 *                     fix:
 *                       type: string
 *                 security:
 *                   type: object
 *                   properties:
 *                     warnings:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           severity:
 *                             type: string
 *                             enum: [warning, error]
 *                           message:
 *                             type: string
 *                           fix:
 *                             type: string
 *       400:
 *         description: Invalid URL or SSRF protection triggered
 *       401:
 *         description: Not authenticated
 */
