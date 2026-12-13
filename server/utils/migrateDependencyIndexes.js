import Dependency from '../models/Dependency.js'

// Remove unique indexes from earlier dependency schemas before creating the
// version-aware index, which permits multiple resolved versions per project.
export default async function migrateDependencyIndexes() {
  let indexes
  try {
    indexes = await Dependency.collection.indexes()
  } catch (error) {
    // A brand-new database may not have created this collection yet.
    if (error.code === 26 || error.codeName === 'NamespaceNotFound') return
    throw error
  }

  for (const index of indexes) {
    if (index.unique && index.name !== 'projectId_1_packageName_1_installedVersion_1_dependencyType_1' &&
      ['projectId,packageName', 'projectId,packageName,dependencyType'].includes(Object.keys(index.key).join(','))) {
      await Dependency.collection.dropIndex(index.name)
      console.log('Removed obsolete dependency uniqueness index.')
    }
  }

  await Dependency.collection.createIndex(
    { projectId: 1, packageName: 1, installedVersion: 1, dependencyType: 1 },
    { unique: true, name: `projectId_1_packageName_1_installedVersion_1_dependencyType_1` },
  )
}
