import Dependency from '../models/Dependency.js'

// Remove the unique index used by the earlier project/package-only schema.
// Package names may now occur once in each dependency type for a project.
export default async function migrateDependencyIndexes() {
  let indexes
  try {
    indexes = await Dependency.collection.indexes()
  } catch (error) {
    // A brand-new database may not have created this collection yet.
    if (error.code === 26 || error.codeName === 'NamespaceNotFound') return
    throw error
  }

  const obsoleteIndex = indexes.find((index) =>
    index.name === 'projectId_1_packageName_1' &&
    index.unique === true &&
    Object.keys(index.key).join(',') === 'projectId,packageName',
  )

  if (obsoleteIndex) {
    await Dependency.collection.dropIndex(obsoleteIndex.name)
    console.log('Removed obsolete dependency uniqueness index.')
  }
}
