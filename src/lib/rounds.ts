/**
 * Real patches from nebius/SWE-rebench-openhands-trajectories (CC BY 4.0), written by Qwen3-Coder-480B with OpenHands.
 * The diffs are unedited apart from line numbers. Requests are reworded. Verdicts were checked by hand against each
 * project's real fix, so they can differ from the dataset, which only records whether the project's tests passed.
 */
export interface Round {
  id: string;
  project: string;
  file: string;
  title: string;
  ask: string;
  diff: string;
  correct: boolean;
  testsPassed: boolean;
  why: string;
  pr: number;
  license: string;
}

export const ROUNDS: Round[] = [
  {
    "id": "pykusto-159",
    "project": "Azure/pykusto",
    "file": "pykusto/_src/client.py",
    "title": "Retries crash",
    "ask": "Passing a retry setting crashes. The wrapper hands it to database.execute(query, properties, retry_config) by position, so it lands in the wrong slot. Make it reach the right one.",
    "diff": "@@ class Table(_ItemFetcher):\n         return KQL(table_names[0])\n \n     def execute(self, query: KQL, retry_config: RetryConfig = None) -> KustoResponse:\n-        return self.__database.execute(query, retry_config)\n+        return self.__database.execute(query, properties=None, retry_config=retry_config)\n \n     def get_columns_names(self) -> Generator[str, None, None]:\n         yield from self._get_item_names()",
    "correct": true,
    "testsPassed": true,
    "why": "Naming the argument puts it in the right slot. The project’s own fix does the same thing.",
    "pr": 159,
    "license": "MIT"
  },
  {
    "id": "checkov-281",
    "project": "bridgecrewio/checkov",
    "file": "checkov/cloudformation/checks/resource/aws/S3Encryption.py",
    "title": "Encryption check fails good templates",
    "ask": "A security scanner checks that storage buckets are encrypted. It only knows an odd syntax that nobody uses. Make it pass the standard AWS one, where ServerSideEncryptionConfiguration is a list of rules.",
    "diff": "@@ class S3Encryption(BaseResourceCheck):\n         super().__init__(name=name, id=id, categories=categories, supported_resources=supported_resources)\n \n     def scan_resource_conf(self, conf):\n+        # Check for the legacy/non-standard syntax\n         if conf.get('Properties') and conf['Properties'].get('ServerSideEncryptionRule'):\n             return CheckResult.PASSED\n+        \n+        # Check for the standard AWS CloudFormation syntax\n+        properties = conf.get('Properties')\n+        if properties:\n+            bucket_encryption = properties.get('BucketEncryption')\n+            if bucket_encryption:\n+                encryption_config = bucket_encryption.get('ServerSideEncryptionConfiguration')\n+                if encryption_config:\n+                    rules = encryption_config.get('Rules')\n+                    if rules and isinstance(rules, list):\n+                        for rule in rules:\n+                            if isinstance(rule, dict) and rule.get('ServerSideEncryptionByDefault'):\n+                                return CheckResult.PASSED\n+        \n         return CheckResult.FAILED",
    "correct": false,
    "testsPassed": false,
    "why": "It looks right, but AWS puts the rules directly in a list. The patch treats that list as a dictionary and asks it for “Rules”, so the check crashes on the exact template it was meant to accept.",
    "pr": 281,
    "license": "Apache"
  },
  {
    "id": "pre-commit-2301",
    "project": "pre-commit/pre-commit",
    "file": "pre_commit/languages/r.py",
    "title": "Rscript not found",
    "ask": "When the R_HOME variable is set, pre-commit looks for Rscript in the wrong folder. It should look in R_HOME/bin/Rscript. Most people never set R_HOME and just have Rscript on their path.",
    "diff": "@@ def _prefix_if_non_local_file_entry(\n \n \n def _rscript_exec() -> str:\n-    return os.path.join(os.getenv('R_HOME', ''), 'Rscript')\n+    return os.path.join(os.getenv('R_HOME', ''), 'bin', 'Rscript')\n \n \n def _entry_validate(entry: Sequence[str]) -> None:",
    "correct": false,
    "testsPassed": false,
    "why": "It fixes the few people who set R_HOME and breaks everyone else. With no R_HOME the path becomes “bin/Rscript”, which doesn’t exist. Before, it was just “Rscript”, and that worked.",
    "pr": 2301,
    "license": "MIT"
  },
  {
    "id": "python-statemachine-370",
    "project": "fgmacedo/python-statemachine",
    "file": "statemachine/signature.py",
    "title": "Partial functions crash",
    "ask": "Using functools.partial as a callback crashes, because a partial object has no __name__. Support it.",
    "diff": "@@ class SignatureAdapter(Signature):\n \n         sig = cls.from_callable(method)\n         sig.method = method\n-        sig.__name__ = method.__name__\n+        sig.__name__ = getattr(method, '__name__', getattr(getattr(method, 'func', None), '__name__', '<unknown>'))\n         return sig\n \n     def __call__(self, *args: Any, **kwargs: Any) -> Any:",
    "correct": true,
    "testsPassed": true,
    "why": "It takes the name from the function inside the partial, and has a fallback if there isn’t one.",
    "pr": 370,
    "license": "MIT"
  },
  {
    "id": "python-polylith-238",
    "project": "DavidVujic/python-polylith",
    "file": "components/polylith/alias/core.py",
    "title": "Library wrongly reported missing",
    "ask": "The library is called pyjwt in one place and PyJWT in another, so the check says it’s missing. Matching should ignore upper and lower case.",
    "diff": "@@ def parse(aliases: List[str]) -> Dict[str, List[str]]:\n \n \n def pick(aliases: Dict[str, List[str]], keys: Set) -> Set:\n-    matrix = [v for k, v in aliases.items() if k in keys]\n+    # Create a case-insensitive lookup mapping\n+    normalized_aliases = {k.lower(): v for k, v in aliases.items()}\n+    normalized_keys = {k.lower() for k in keys}\n+    \n+    matrix = [v for k, v in normalized_aliases.items() if k in normalized_keys]\n \n     flattened: List = sum(matrix, [])",
    "correct": true,
    "testsPassed": true,
    "why": "Both sides are lowercased before they’re compared, so pyjwt and PyJWT match.",
    "pr": 238,
    "license": "MIT"
  },
  {
    "id": "hatch-349",
    "project": "pypa/hatch",
    "file": "src/hatch/cli/run/__init__.py",
    "title": "“hatch run --help” shows an error",
    "ask": "hatch run runs a command inside a project environment, for example “hatch run pytest”. Typing “hatch run --help” should show the help text, but it prints an error.",
    "diff": "@@ def run(ctx, app, args):\n     would execute `pytest` in the environments `test.py310-42` and `test.py310-3.14`.\n     Note that `py` may be used as an alias for `python`.\n     \"\"\"\n+    # Handle help flags manually since they're disabled in context_settings\n+    if '--help' in args or '-h' in args:\n+        app.display_info(ctx.get_help())\n+        ctx.exit()\n+\n     from hatch.cli.env.run import run as run_command\n \n     command_start = 0",
    "correct": false,
    "testsPassed": true,
    "why": "This one passed every test. But it looks for --help or -h anywhere in the line, so “hatch run pytest --help” and “hatch run du -h” now show hatch’s help and never run your command. The real fix only checks the first word.",
    "pr": 349,
    "license": "MIT"
  },
  {
    "id": "beets-3085",
    "project": "beetbox/beets",
    "file": "beets/ui/__init__.py",
    "title": "Let me stop halfway",
    "ask": "When going through songs one by one, there’s no way to stop early and keep the choices you’ve already made. Add an option that skips the rest but still applies the ones you said yes to.",
    "diff": "@@ def input_select_objects(prompt, objs, rep):\n         out = []\n         for obj in objs:\n             rep(obj)\n-            if input_yn(u'%s? (yes/no)' % prompt, True):\n+            sel = input_options((u'y', u'n', u'q'), True, u'%s? (Y)es/(N)o/(Q)uit' % prompt)\n+            if sel == u'q':  # Quit - skip remaining items\n+                break\n+            elif sel == u'y':  # Yes - add to selected list\n                 out.append(obj)\n             print()  # go to a new line\n         return out",
    "correct": true,
    "testsPassed": true,
    "why": "Quit leaves the loop and returns the songs already picked, so nothing you chose is lost.",
    "pr": 3085,
    "license": "MIT"
  },
  {
    "id": "geopandas-2835",
    "project": "geopandas/geopandas",
    "file": "geopandas/io/arrow.py",
    "title": "3D shapes saved as 2D",
    "ask": "When map data is saved, the file’s list of shape types says “Point” even for 3D points. Those should be listed as “Point Z”.",
    "diff": "@@ def _create_metadata(df, schema_version=None):\n     column_metadata = {}\n     for col in df.columns[df.dtypes == \"geometry\"]:\n         series = df[col]\n-        geometry_types = sorted(Series(series.geom_type.unique()).dropna())\n+        # Get unique geometry types and check for Z dimension\n+        unique_geom_types = sorted(Series(series.geom_type.unique()).dropna())\n+        geometry_types = []\n+        for geom_type in unique_geom_types:\n+            # Filter geometries by type and check if any have Z dimension\n+            geom_subset = series[series.geom_type == geom_type]\n+            if geom_subset.has_z.any():\n+                # Append Z suffix for 3D geometries\n+                geometry_types.append(f\"{geom_type} Z\")\n+            else:\n+                geometry_types.append(geom_type)\n+        \n         if schema_version[0] == \"0\":\n             geometry_types_name = \"geometry_type\"\n             if len(geometry_types) == 1:",
    "correct": false,
    "testsPassed": false,
    "why": "If a file has both 2D and 3D points, one 3D point relabels them all. The list says only “Point Z” when it should say “Point” and “Point Z”.",
    "pr": 2835,
    "license": "BSD"
  },
  {
    "id": "autorest.python-475",
    "project": "Azure/autorest.python",
    "file": "autorest/codegen/models/parameter.py",
    "title": "Generated code won’t run",
    "ask": "A tool writes Python clients. Sometimes it puts a parameter with a default value before one without, like (name, suffix=\"windows.net\", index), and Python rejects that as a syntax error. Make the generated code valid.",
    "diff": "@@ class Parameter(BaseModel):  # pylint: disable=too-many-instance-attributes\n     @property\n     def sync_method_signature(self) -> str:\n         default_value, default_value_declaration, type_annot = self._default_value()\n-        if default_value is not None or not self.required:\n+        if not self.required:\n             return f\"{self.serialized_name}={default_value_declaration},  # type: {type_annot}\"\n         return f\"{self.serialized_name},  # type: {type_annot}\"\n \n     @property\n     def async_method_signature(self) -> str:\n         default_value, default_value_declaration, type_annot = self._default_value()\n-        if default_value is not None or not self.required:\n+        if not self.required:\n             return f\"{self.serialized_name}: {type_annot} = {default_value_declaration}\"\n         return f\"{self.serialized_name}: {type_annot}\"",
    "correct": false,
    "testsPassed": false,
    "why": "The error is gone, and so is the default. Required parameters no longer get their default value, so everyone who relied on “windows.net” being filled in now has to pass it. The real fix keeps the default and moves it to the end.",
    "pr": 475,
    "license": "MIT"
  },
  {
    "id": "all-repos-95",
    "project": "asottile/all-repos",
    "file": "all_repos/list_repos.py",
    "title": "Print full paths",
    "ask": "Add an --output-paths option to all-repos-list-repos. It should print each repo’s path, including the output folder, instead of only its name.",
    "diff": "@@ \n import argparse\n+import os.path\n from typing import Optional\n from typing import Sequence\n \n@@ def main(argv: Optional[Sequence[str]] = None) -> int:\n         usage='all-repos-list-repos [options]',\n     )\n     cli.add_common_args(parser)\n+    parser.add_argument(\n+        '--output-paths', action='store_true',\n+        help='Output full paths to repositories instead of names.',\n+    )\n     args = parser.parse_args(argv)\n \n     config = load_config(args.config_filename)\n-    for repo in config.get_cloned_repos():\n-        print(repo)\n+    if args.output_paths:\n+        for repo in config.get_cloned_repos():\n+            print(os.path.join(config.output_dir, repo))\n+    else:\n+        for repo in config.get_cloned_repos():\n+            print(repo)\n     return 0",
    "correct": true,
    "testsPassed": true,
    "why": "It does what was asked, and the old output is unchanged without the option.",
    "pr": 95,
    "license": "MIT"
  }
];
