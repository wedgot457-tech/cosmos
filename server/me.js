const { getOrCreateCurrentUser, pubId } = require("./_lib/auth");

module.exports = async (req, res) => {
  const user = await getOrCreateCurrentUser(req, res);
  res.status(200).json({ ...user, publicId: pubId(user.id) });
};
