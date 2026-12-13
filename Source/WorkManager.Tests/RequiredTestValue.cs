using System.Runtime.CompilerServices;

namespace LordKuper.WorkManager.Tests;

internal static class RequiredTestValue
{
    /// <summary>
    ///     Fails with the original expression when a test needs a value that the game or mod API can leave unset.
    /// </summary>
    internal static T Get<T>(T? value, [CallerArgumentExpression(nameof(value))] string? expression = null)
        where T : class
    {
        return value ?? throw new AssertionException($"Expected {expression} to have a value.");
    }
}
