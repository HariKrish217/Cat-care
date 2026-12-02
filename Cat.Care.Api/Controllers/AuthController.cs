
using Cat.Care.Api.DTOs;
using CatCare.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace Cat.Care.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager)
    {
        _userManager = userManager;
        _signInManager = signInManager;
    }


    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        // Create a new user
        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            DisplayName = request.DisplayName,
            CreatedAt = DateTime.UtcNow
        };

        // Create user and hash password
        var result = await _userManager.CreateAsync(
            user,
            request.Password
        );

        // Return Identity validation errors
        if (!result.Succeeded)
        {
            return BadRequest(new
            {
                errors = result.Errors.Select(e => e.Description)
            });
        }

        // Assign the Author role
        var roleResult = await _userManager.AddToRoleAsync(
            user,
            "Author"
        );

        // Roll back user creation if role assignment fails
        if (!roleResult.Succeeded)
        {
            await _userManager.DeleteAsync(user);

            return StatusCode(500, new
            {
                message = "Could not assign the Author role."
            });
        }

        return StatusCode(201, new
        {
            message = "Account created successfully.",

            user = new
            {
                user.Id,
                user.Email,
                user.DisplayName,
                role = "Author"
            }
        });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var result = await _signInManager.PasswordSignInAsync(
            request.Email,
            request.Password,
            request.RememberMe,
            lockoutOnFailure: true
        );

        if (result.IsLockedOut)
        {
            return StatusCode(423, new
            {
                message = "Account temporarily locked. Try again later."
            });
        }

        if (!result.Succeeded)
        {
            return Unauthorized(new
            {
                message = "Invalid email or password."
            });
        }

        var user = await _userManager.FindByEmailAsync(request.Email);

        var roles = await _userManager.GetRolesAsync(user!);

        return Ok(new
        {
            message = "Login successful.",
            user = new
            {
                user!.Id,
                user.Email,
                user.DisplayName,
                roles
            }
        });
    }


    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetCurrentUser()
    {
        var user = await _userManager.GetUserAsync(User);

        if (user == null)
        {
            return Unauthorized();
        }

        var roles = await _userManager.GetRolesAsync(user);

        return Ok(new
        {
            user.Id,
            user.Email,
            user.DisplayName,
            roles
        });
    }


    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await _signInManager.SignOutAsync();

        return Ok(new
        {
            message = "Logged out successfully."
        });
    }



}
