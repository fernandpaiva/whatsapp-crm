using WhatsappCrm.Api.Services;

namespace WhatsappCrm.Tests;

public class NormalizePhoneTests
{
    [Theory]
    [InlineData("(19) 99999-0000", "19999990000")]
    [InlineData("+55 19 99999-0000", "5519999990000")]
    [InlineData("19999990000", "19999990000")]
    [InlineData("sem número", "")]
    public void Mantem_so_os_digitos(string input, string expected) =>
        Assert.Equal(expected, MessageService.NormalizePhone(input));
}
