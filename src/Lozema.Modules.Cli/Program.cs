using Lozema.Modules;
using Lozema.Modules.Cli;

const string Help = """
    lozema-module <command>

      new <publisher.name>     Starts a new module in a folder of this name.
          --name-ar <text>     What people call it in Arabic. Default: the name from the id.
          --name-en <text>     The same in English.
          --publisher <text>   Who makes it. Default: the first part of the id.
          --packages <folder>  Also look for the Lozema packages in this folder, before they are on NuGet.
      pack <folder>            Builds the module and makes its package.
          --out <folder>       Where to put it. Default: here.
          --key <file>         Signs it with this private key.
      check <file.lzmod>       Reads a package and says what is in it and what is wrong.
          --key <file>         Also checks the signature with this public key.
      keys <name>              Makes <name>.private.pem and <name>.public.pem.
          --out <folder>       Where to put them. Default: here.
      sign <file.lzmod>        Signs a package that exists.
          --key <file>         The private key.
      release <file.lzmod>     Adds a signed package to the list of releases that servers ask for.
          --key <file>         The private key.
          --list <file>        The list. Default: releases.json beside the package.
          --channel <name>     stable, beta or development. Default: what the version says, such as 2.0.0-beta.1.
          For a build of Lozema itself (.tar.gz) also --version, --commit, and --changes <folder with CHANGELOG.md>.
      withdraw <id@version>    Tells every server that a release must not be used any more.
          --ar <text> --en <text>   The reason, for people.
          --key, --list        As above.

    A command that fails says why and ends with 1.
    """;

try
{
    var given = Arguments.Read(args);
    switch (given.Command)
    {
        case "new":
            NewModule.Make(given);
            break;
        case "pack":
            Packing.Pack(given);
            break;
        case "check":
            Packing.Check(given);
            break;
        case "keys":
            Signing.MakeKeys(given);
            break;
        case "sign":
            Signing.Sign(given);
            break;
        case "release":
            Releasing.Add(given);
            break;
        case "withdraw":
            Releasing.Withdraw(given);
            break;
        case "" or "help" or "--help" or "-h":
            Console.WriteLine(Help);
            break;
        default:
            throw new CommandException($"There is no command \"{given.Command}\". \"lozema-module help\" lists them.");
    }
    return 0;
}
catch (ModulePackageException error)
{
    foreach (var problem in error.Problems)
        Console.Error.WriteLine(problem);
    return 1;
}
catch (Exception error) when (error is CommandException or IOException or UnauthorizedAccessException)
{
    Console.Error.WriteLine(error.Message);
    return 1;
}
