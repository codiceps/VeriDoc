const crypto = require('crypto');

// Map<userId, { role, connections: Set<Response> }>
const clients = new Map();

// Map<token, { userId, role, expiresAt }>
const streamTokens = new Map();

exports.generateStreamToken = (userId, role) => {
  const token = crypto.randomUUID();
  // Valid for 60 seconds
  const expiresAt = Date.now() + 60000;
  streamTokens.set(token, { userId, role, expiresAt });
  return token;
};

exports.validateAndConsumeToken = (token) => {
  const data = streamTokens.get(token);
  if (!data) return null;
  
  if (Date.now() > data.expiresAt) {
    streamTokens.delete(token);
    return null;
  }
  
  streamTokens.delete(token);
  return { userId: data.userId, role: data.role };
};

exports.addClient = (userId, role, res) => {
  if (!clients.has(userId)) {
    clients.set(userId, { role, connections: new Set() });
  }
  clients.get(userId).connections.add(res);
};

exports.removeClient = (userId, res) => {
  if (clients.has(userId)) {
    const userClients = clients.get(userId);
    userClients.connections.delete(res);
    if (userClients.connections.size === 0) {
      clients.delete(userId);
    }
  }
};

exports.notifyUser = (userId, payload) => {
  if (clients.has(userId)) {
    const userClients = clients.get(userId);
    const data = `data: ${JSON.stringify(payload)}\n\n`;
    userClients.connections.forEach(res => {
      res.write(data);
    });
  }
};

exports.notifyRole = (targetRole, payload) => {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const [userId, userClients] of clients.entries()) {
    if (userClients.role === targetRole) {
      userClients.connections.forEach(res => {
        res.write(data);
      });
    }
  }
};
