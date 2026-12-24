import io

path = 'test/host-security.test.mjs'
src = io.open(path, encoding='utf-8').read()

# 1) add rm() to the fs/promises import for recursive teardown
old_import = "import { mkdtemp, mkdir, readdir, copyFile, writeFile, readFile, unlink, rmdir } from 'node:fs/promises'"
new_import = "import { mkdtemp, mkdir, readdir, copyFile, writeFile, readFile, unlink, rmdir, rm } from 'node:fs/promises'"
if old_import in src:
    src = src.replace(old_import, new_import, 1)
    print('import updated')
else:
    print('WARN: import line not matched')

# 2) replace the per-entry rmdir teardown with one recursive removal
old_cleanup = """  t.after(async () => {
    // The fixture owns only regular files it created; no recursive deletion.
    for (const entry of await readdir(lib, { withFileTypes: true })) {
      assert.equal(entry.isFile(), true)
      await unlink(join(lib, entry.name))
    }
    await rmdir(lib)
    await unlink(profileConfig).catch(error => { if (error.code !== 'ENOENT') throw error })
    // A scoped package name ('@neoiw/dsh-translate') makes this two levels deep,
    // so remove the deepest level first and then its parent scope directory.
    await rmdir(profileConfigDir).catch(error => { if (error.code !== 'ENOENT') throw error })
    await rmdir(dirname(profileConfigDir)).catch(error => { if (error.code !== 'ENOENT' && error.code !== 'ENOTEMPTY') throw error })
    await unlink(join(dir, 'package.json'))
    await rmdir(dir)
  })"""

new_cleanup = """  t.after(async () => {
    // mkdtemp() handed this fixture a private directory under the repository
    // root, so the entire subtree belongs to the fixture. Remove it recursively:
    // the previous per-entry rmdir() sequence leaked a directory whenever the
    // host wrote something the cleanup did not enumerate (e.g. the profile
    // config under '@neoiw/dsh-translate/'), which piled up .test-host-* debris
    // in the repository on failing runs.
    await rm(dir, { recursive: true, force: true })
  })"""

if old_cleanup in src:
    src = src.replace(old_cleanup, new_cleanup, 1)
    print('cleanup replaced')
else:
    print('WARN: cleanup block not matched')

io.open(path, 'w', encoding='utf-8', newline='\n').write(src)
print('written')
