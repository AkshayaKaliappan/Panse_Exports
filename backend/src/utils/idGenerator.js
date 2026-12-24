const prisma = require('./prisma');

async function getNextId(modelName, prefix, idField = 'id') {
  try {
    const count = await prisma[modelName].count();
    let nextNum = count + 1;
    let candidateId = `${prefix}-${String(nextNum).padStart(4, '0')}`;
    
    // Check for collision just in case of deletions
    let exists = await prisma[modelName].findFirst({
      where: { [idField]: candidateId }
    });
    
    while (exists) {
      nextNum += 1;
      candidateId = `${prefix}-${String(nextNum).padStart(4, '0')}`;
      exists = await prisma[modelName].findFirst({
        where: { [idField]: candidateId }
      });
    }

    return candidateId;
  } catch (error) {
    // Fallback timestamp-based ID if database table is empty or error
    return `${prefix}-${Date.now().toString().slice(-6)}`;
  }
}

module.exports = {
  getNextId
};

